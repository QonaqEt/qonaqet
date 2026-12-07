#!/usr/bin/env python3
"""deploy/docker-compose.prod.yml (staging + prod, E20-T06) üçün statik yoxlamalar.

    python3 -m unittest discover -s deploy/tests -v
"""
from __future__ import annotations

import json
import re
import subprocess
import tempfile
import unittest
from pathlib import Path

from test_compose import FORBIDDEN_TAG, _path, render as render_dev

DEPLOY = Path(__file__).resolve().parents[1]
COMPOSE = DEPLOY / "docker-compose.prod.yml"
PROD = DEPLOY / "prod"
DEPLOY_SH = DEPLOY / "release" / "deploy.sh"

INFRA = {"mongo", "postgres", "valkey", "rabbitmq", "rustfs", "rustfs-init"}
APPS = {"api", "integration-api", "worker", "landing", "business-portal", "admin"}
BACKEND = {"api", "integration-api", "worker", "migrate"}
SECRETISH = re.compile(r"(PASSWORD|PASS|SECRET|_KEY|SigningKey|AppKey|ConnectionString|Uri|Credentials)", re.IGNORECASE)


def render(env: dict[str, str], *profiles: str) -> subprocess.CompletedProcess[str]:
    cmd = ["docker", "compose", "-f", str(COMPOSE)]
    for profile in profiles:
        cmd += ["--profile", profile]
    cmd += ["config", "--format", "json"]
    return subprocess.run(cmd, capture_output=True, text=True, env={"PATH": _path(), **env})


def markers(environment: dict[str, str]) -> set[str]:
    return {k for k in environment if k.endswith("_ENV_MARKER")}


class ProdComposeTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls) -> None:
        cls.tmp = tempfile.TemporaryDirectory()
        config = Path(cls.tmp.name)
        # compose config env_file-ları environment-ə açır: hər fayla marker qoyulur ki, kimin nəyi oxuduğu görünsün.
        for name, body in (("infra.env", "INFRA_ENV_MARKER=1\n"), ("app.env", "APP_ENV_MARKER=1\n"), ("web.env", "WEB_ENV_MARKER=1\n"), ("mongo-keyfile", "")):
            (config / name).write_text(body, encoding="utf-8")
        cls.env = {
            "QONAQET_CONFIG_DIR": str(config),
            "QONAQET_ENVIRONMENT": "Staging",
            "QONAQET_VERSION": "0123456789abcdef0123456789abcdef01234567",
            "BACKUP_ROOT": "/srv/qonaqet-backups/staging",
        }
        out = render(cls.env, "migrate")
        if out.returncode != 0:
            raise AssertionError(out.stderr)
        cls.services = json.loads(out.stdout)["services"]

    @classmethod
    def tearDownClass(cls) -> None:
        cls.tmp.cleanup()

    def test_required_variables_have_no_defaults(self) -> None:
        for key in ("QONAQET_VERSION", "QONAQET_CONFIG_DIR", "QONAQET_ENVIRONMENT", "BACKUP_ROOT"):
            env = {k: v for k, v in self.env.items() if k != key}
            result = render(env)
            self.assertNotEqual(result.returncode, 0, f"{key} olmadan render olunmamalıdır")
            self.assertIn(key, result.stderr)

    def test_services_are_infrastructure_apps_and_migrate_only(self) -> None:
        self.assertEqual(set(self.services), INFRA | APPS | {"migrate"})
        default = json.loads(render(self.env).stdout)["services"]
        self.assertNotIn("migrate", default, "migrate yalnız profillə (deploy.sh) işləyir")

    def test_no_secret_lives_in_the_compose_file(self) -> None:
        text = COMPOSE.read_text(encoding="utf-8")
        for line in text.splitlines():
            stripped = line.strip()
            if stripped.startswith("#") or ":" not in stripped:
                continue
            key = stripped.split(":", 1)[0].strip().strip('"-').strip()
            if SECRETISH.search(key):
                self.fail(f"sirr compose-dadır, env_file-da olmalıdır: {stripped}")
        self.assertNotRegex(text, r"\$\{[A-Z_]*(PASSWORD|SECRET|KEY)[A-Z_]*", "sirr interpolasiyası olmamalıdır")
        self.assertNotIn("dev-only", text)

    def test_backends_read_secrets_from_app_env_and_never_migrate_on_start(self) -> None:
        for name in BACKEND:
            environment = self.services[name]["environment"]
            self.assertEqual(markers(environment), {"APP_ENV_MARKER"}, name)
            self.assertEqual(environment["ASPNETCORE_ENVIRONMENT"], "Staging")
            self.assertEqual(environment["Mongo__ApplyMigrationsOnStartup"], "false")
            self.assertEqual(environment["Postgres__ApplyMigrationsOnStartup"], "false")
            self.assertEqual(environment["Mongo__SeedDemoData"], "false")
        self.assertEqual(self.services["migrate"]["command"], ["--migrate"])
        self.assertTrue(self.services["migrate"]["image"].split(":")[0].endswith("/qonaqet-worker"))

    def test_infrastructure_reads_only_infra_env_and_exposes_no_ports(self) -> None:
        for name in INFRA:
            svc = self.services[name]
            self.assertEqual(markers(svc.get("environment", {})), {"INFRA_ENV_MARKER"}, name)
            self.assertNotIn("ports", svc, f"{name}: infrastruktur portu host-a açılmamalıdır")

    def test_app_ports_bind_to_localhost_only(self) -> None:
        for name, svc in self.services.items():
            for port in svc.get("ports", []):
                self.assertEqual(port.get("host_ip"), "127.0.0.1", f"{name}: {port}")
        for name in ("api", "worker"):
            self.assertNotIn("ports", self.services[name], f"{name}: yalnız daxili şəbəkədə")

    def test_app_images_come_from_ghcr_with_the_release_version(self) -> None:
        for name in APPS:
            image = self.services[name]["image"]
            self.assertEqual(image, f"ghcr.io/qonaqet/qonaqet-{name}:{self.env['QONAQET_VERSION']}")
            self.assertNotIn("build", self.services[name])

    def test_infrastructure_images_match_the_dev_pins(self) -> None:
        dev = render_dev()["services"]
        for name in INFRA:
            image = self.services[name]["image"]
            self.assertEqual(image, dev[name]["image"], f"{name}: dev və prod eyni versiyada olmalıdır")
            self.assertIsNone(FORBIDDEN_TAG.search(image.rsplit(":", 1)[-1]))

    def test_stores_require_authentication(self) -> None:
        mongo = self.services["mongo"]
        self.assertIn("--keyFile", mongo["command"])
        self.assertIn("--authenticationDatabase", " ".join(mongo["healthcheck"]["test"]))
        self.assertIn("--requirepass", " ".join(self.services["valkey"]["command"]))

    def test_long_running_services_restart_and_rotate_logs(self) -> None:
        for name, svc in self.services.items():
            self.assertEqual(svc["logging"]["options"]["max-size"], "50m", name)
            if name in {"rustfs-init", "migrate"}:
                self.assertEqual(svc["restart"], "no", name)
            else:
                self.assertEqual(svc["restart"], "unless-stopped", name)

    def test_worker_monitors_backups(self) -> None:
        worker = self.services["worker"]
        self.assertEqual(worker["environment"]["Monitoring__BackupStatusPath"], "/var/lib/qonaqet/backup-status")
        volume = worker["volumes"][0]
        self.assertEqual(volume["source"], "/srv/qonaqet-backups/staging/status")
        self.assertTrue(volume["read_only"])

    def test_env_examples_hold_no_secret_values(self) -> None:
        for path in PROD.glob("*.env.example"):
            for line in path.read_text(encoding="utf-8").splitlines():
                if line.startswith("#") or "=" not in line:
                    continue
                key, value = line.split("=", 1)
                if re.search(r"(PASSWORD|PASS|SECRET|SigningKey|AppKey|CredentialsJson|Secret)", key):
                    self.assertRegex(value, r"^(|<[A-Z_]+>)$", f"{path.name}: {key} boş və ya yer tutucu olmalıdır")
                if "://" in value and "@" in value:
                    self.assertRegex(value, r"<[A-Z_]+>@", f"{path.name}: {key} parolu yer tutucu olmalıdır")

    def test_deploy_script_migrates_before_switching_apps_and_can_roll_back(self) -> None:
        script = DEPLOY_SH.read_text(encoding="utf-8")
        migrate = script.index("run --rm migrate")
        switch = script.index('up_apps "$version"')
        self.assertLess(migrate, switch, "miqrasiya app-lardan əvvəl olmalıdır")
        self.assertIn("--rollback", script)
        self.assertIn('up_apps "$previous"', script)
        self.assertNotRegex(script, r"\bdown\b|volume rm|system prune|rm -rf", "deploy heç nəyi silmir")


if __name__ == "__main__":
    unittest.main()
