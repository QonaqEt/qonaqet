# 0010 — Angular UI qaydalarını komanda özü yazır

- **Status:** Accepted (repo sahibi, 2026-12-06)
- **Tarix:** 2026-12-06
- **Qərar verən:** repo sahibi
- **Əlaqəli:** E17-T10, E17–E19

## Kontekst

`CLAUDE.md` → "Angular UI guidelines" bölməsi UI həmkarından gözlənilirdi (PENDING). Bu səbəbdən E17, E18 və E19-un
ekran tapşırıqları (`blocked-ui-guidelines`) başlanmırdı. UI həmkarı yoxdur; MVP portallar və landing olmadan bitmir.

## Nəzərdən keçirilən variantlar

| Variant | Üstünlük | Çatışmazlıq |
|---|---|---|
| A. Dizayneri gözləmək | Peşəkar vizual dil | Üç epic və E20 qeyri-müəyyən müddətə dayanır |
| B. Hazır komponent kitabxanası (Angular Material və s.) | Sürətli | Brend görünüşü zəif; böyük asılılıq; qaydalar yenə lazımdır |
| C. Qaydaları özümüz yazırıq: Angular CDK + öz `projects/ui` + design token-lər | Asılılıq yoxdur (CDK `@angular/*`-dır), brendə uyğun, sonradan dizayner PR ilə dəqiqləşdirə bilər | Vizual keyfiyyət dizayner işi qədər olmaya bilər |

## Qərar

**C.** Qaydalar `CLAUDE.md` → "Angular UI guidelines"-da: komponent kitabxanası (öz, CDK üzərində), foundation
(spacing/radius/elevation/motion CSS dəyişənləri), layout grid, komponent qaydaları, WCAG 2.2 AA, hərəkət, adlandırma.
Yeni semantik rəng token-ləri (`surface`, `text.muted`, `status`, `border`, `focus`) `tokens.json`-a əlavə olunur və
kontrast cütləri `contrast-pairs.json`-da yoxlanılır. `blocked-ui-guidelines` etiketi götürülür.

## Nəticələr

- Müsbət: E17–E19 ekranları başlaya bilər; bütün app-lar eyni qaydalarla qurulur.
- Mənfi / qəbul edilən risk: dizayner gələndə vizual düzəlişlər lazım ola bilər — token və `projects/ui` səviyyəsində edilir.
- `CLAUDE.md`-də dəyişən sətirlər: "Angular UI guidelines" bölməsi, Web stack cədvəlində "UI components", Coding rules-da Angular qaydası, E17–E19 epic təsviri.

## Yenidən baxış

UI dizayneri komandaya qoşulanda.
