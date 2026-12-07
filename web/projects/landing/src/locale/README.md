# Landing tərcümələri (`@angular/localize`)

Mənbə dili **az**-dır: şablonlardakı bütün mətnlər `i18n` atributu ilə işarələnir, TypeScript-dəki mətnlər `$localize`
ilə. `en` və `ru` üçün struktur hazırdır, tərcümələr hələ yoxdur (MVP yalnız Azərbaycan dilindədir).

Tərcümə əlavə etmək:

```bash
npx ng extract-i18n landing            # projects/landing/src/locale/messages.xlf (git-ə düşmür)
# messages.xlf-dəki <unit>-ləri messages.en.xlf / messages.ru.xlf-ə köçürüb hər <segment>-ə <target> yazın
npx ng build landing --localize        # dist/landing/browser/{az,en,ru}/
```

Lokalizasiyalı build-ə keçəndə `angular.json`-da `i18n.sourceLocale.baseHref` və server tərəfdə dil seçimi
(`/en/...`, `/ru/...`) ayrıca task kimi əlavə olunur.
