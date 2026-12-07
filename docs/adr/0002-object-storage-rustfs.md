# 0002 — Obyekt saxlama: RustFS

- **Status:** Accepted (dependency policy-yə müddətli istisna)
- **Tarix:** 2026-11-11
- **Qərar verən:** repo sahibi
- **Yenidən baxış:** 6 ayda bir — son baxış: 2026-12-07 (`E20-T04`), növbəti: 2027-06-07

## Kontekst

Fayllar (təsdiq sənədləri, loqolar, banner-lər, kataloq şəkilləri, CSV-lər) S3 uyğun obyekt
saxlamada yerləşir. `CLAUDE.md` → "Dependency policy" **tək-tərtibatçılı və ya yetkin olmayan**
layihələri qadağan edir, həmçinin **MinIO**-nu (Fevral 2026-da arxivləşdirilib) açıq şəkildə
qadağan edir.

Buna baxmayaraq `CLAUDE.md` → Infrastructure cədvəli obyekt saxlama kimi **RustFS**-i seçir.
RustFS gənc layihədir (GA Sentyabr 2026), yəni formal olaraq siyasətə ziddir. Bu ADR həmin
ziddiyyəti açıq şəkildə qeydə alır.

## Nəzərdən keçirilən variantlar

| Variant | Üstünlük | Çatışmazlıq |
|---|---|---|
| **MinIO** | Geniş yayılmış, tanış | Arxivləşdirilib; AGPL/lisenziya riski — siyasətlə qadağandır |
| **Ceph RGW** | Yetkin, sübut olunmuş | Tək node üçün ağır; əməliyyat yükü böyükdür |
| **İdarə olunan S3** (AWS/Cloudflare R2 və s.) | Əməliyyat yükü yoxdur | Xarici asılılıq, xərc, məlumatın ölkədən kənarda saxlanması |
| **RustFS** | S3 uyğun, yüngül, Apache-2.0, tək node üçün uyğun | Gənc layihə; uzunmüddətli dayanıqlığı sübut olunmayıb |

## Qərar

RustFS seçilir, lakin **müddətli istisna** kimi:

- Yalnız **GA versiyasına pinlənir** (`rustfs/rustfs:1.0.x`); `latest` və preview tag-ları işlədilmir
- **Distributed rejim** və preview funksiyaları (məs. MinIO on-disk uyğunluğu) **işlədilmir**
- Production: tək node + gündəlik backup (ikinci diskə/host-a replikasiya və ya gecə off-site S3 sinxronu)
- Integration testlər RustFS-i Testcontainers generic container ilə, pinlənmiş image ilə qaldırır

Risk bu şəkildə məhdudlaşdırılır: kod **yalnız S3 API-si** ilə danışır (`IFileStorage` arxasında
`AWSSDK.S3`, `ForcePathStyle = true`). Ona görə saxlama təchizatçısının dəyişdirilməsi **konfiqurasiya
dəyişikliyidir**, kod dəyişikliyi deyil.

**Fallback:** Ceph RGW və ya idarə olunan S3.

## Nəticələr

- Müsbət: yüngül, vendor-neytral, Apache-2.0; dev/staging/prod eyni API ilə işləyir
- Mənfi / qəbul edilən risk: layihə gəncdir; tərk edilmə və ya ciddi zəiflik riski var
- Bu risk **6 aylıq yenidən baxış** və **tez keçid imkanı** (S3 API) ilə idarə olunur
- `CLAUDE.md` → Infrastructure cədvəli bu istisnaya artıq istinad edir

## Yenidən baxış

Hər 6 ayda (`E20-T04` task-ı):

- Cari GA versiyası və buraxılış tezliyi
- Açıq CVE-lər və təhlükəsizlik xəbərdarlıqları
- Layihənin fəallığı (commit-lər, tərtibatçı sayı, idarəetmə)
- Qərar: davam / alternativə keçid — ADR statusu uyğun yenilənir

Hər baxış aşağıda tarixlə qeyd olunur.

### Baxış 2026-12-07 (E20-T04) — qərar: **davam**

**Versiya.** GA buraxılışları: 1.0.0 (2026-09-16), 1.0.1, 1.0.2, 1.0.3, 1.0.4, 1.0.5 (2026-11-10,
əvvəlki pin), 1.0.6 (2026-11-15), **1.0.7 (2026-11-26)**. Buraxılış tezliyi ~1–2 həftədir. Pin
`rustfs/rustfs:1.0.7`-yə qaldırıldı (`deploy/docker-compose.yml`, `deploy/backup/drill.sh`,
`RustFsFixture`). Digest: `sha256:69bd3c4d8d79b74723bfd68c9fbd9085155d4d4b44a5a136d87502f3075cc68c`.

**Təhlükəsizlik.** GitHub Security Advisories, NVD və GitLab advisory bazası yoxlanıldı:

| Advisory | Nə | Bizə təsiri |
|---|---|---|
| GHSA-pq29-69jg-9mxc / CVE-2025-68705 (yüksək) | RPC `read_file_stream` path traversal | alpha.79-da düzəldilib; GA-da yoxdur |
| CVE-2026-55189 (yüksək) | FTP RETR/SIZE/CWD IAM yoxlamasız | beta.9-da düzəldilib; FTP-ni açmırıq |
| GHSA-rhg6-jrf2-29c4 (yüksək) | WebDAV/FTP/SFTP bucket policy bypass | 1.0.2-də düzəldilib; bu listener-ləri açmırıq |
| GHSA-28w4-rp2p-636w, GHSA-j548-9grx-fh4f (yüksək) | Object Lock/WORM bypass | 1.0.1–1.0.2-də düzəldilib; Object Lock işlətmirik (versioning + "silmə yoxdur" kodda) |
| GHSA-xm99-m3gq-83g8 (yüksək) | upload URL bütün bucket-ı oxuyur (rc.5) | GA-dan əvvəl; presigned URL vermirik |
| GHSA-gjph-…, GHSA-g7fq-…, GHSA-wqmc-…, GHSA-q23w-…, GHSA-9wgh-…, GHSA-g8w9-… (orta) | IAM/policy kənar halları, SSE-C ETag, policy dəyişəni dövrəsi | 1.0.2+ düzəlişləri; tək access key, policy/SSE-C/presigned işlətmirik |
| CVE-2026-39360 (orta) | UploadPartCopy icazəsiz | multi-tenant ssenari; bizdə tək açar, tək tətbiq |

1.0.5–1.0.7 üçün açıq (düzəldilməmiş) yüksək advisory tapılmadı. Bizim istifadə səthi dar
olduğu üçün (tək node, tək access key, yalnız S3 API, port yalnız daxili şəbəkədə, FTP/SFTP/WebDAV
söndürülüb, presigned URL yoxdur) advisory-lərin əksəriyyəti bizə tətbiq olunmur.

**Fəallıq.** Layihə çox fəaldır: hər 1–2 həftədən bir buraxılış, advisory-lər açıq dərc olunur
və GA-dan sonra tez düzəldilir. Advisory sayının çox olması həm gənclik riskini, həm də aktiv
təhlükəsizlik prosesini göstərir.

**Yoxlama.** 1.0.7 ilə: compose stack eyni data volume üzərində yeniləndi (bucket və versioning
qorunur), `S3FileStorageTests` + `FilesApiTests` (12 test) yaşıl, restore
drill (`deploy/backup/drill.sh`) `ok: true`.

**Qərar.** RustFS ilə **davam**. Alternativə keçid indi lazım deyil. Keçid planı hazırdır və
konfiqurasiya dəyişikliyidir:

1. Ceph RGW və ya idarə olunan S3-də bucket yaradılır, versioning açılır.
2. `aws s3 sync` ilə köhnə bucket-dan yeni bucket-a köçürülür (obyekt açarları dəyişmir, `files`
   sənədləri toxunulmur).
3. `Storage__ServiceUrl`, `Storage__AccessKey`, `Storage__SecretKey` (və lazımsa `Storage__Bucket`)
   env dəyərləri dəyişdirilir, API/Worker yenidən başladılır.
4. Backup skripti (`deploy/backup/backup.sh`) eyni S3 env-ləri ilə işləyir.

**Növbəti baxışda xüsusi baxılacaq:** 1.1 xəttinin çıxması və onun miqrasiya qeydləri; Object Lock/
IAM sahəsində yeni advisory-lər; layihənin idarəetmə modeli (fond / şirkət).
