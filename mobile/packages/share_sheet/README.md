# share_sheet

QONAQET-in öz paylaşım plugin-i (E14-T07). Xarici paket yoxdur.

| Platforma | Mexanizm |
|---|---|
| Android | `Intent.ACTION_SEND` (`text/plain`, `EXTRA_TEXT`, `EXTRA_SUBJECT`) + `Intent.createChooser` |
| iOS | `UIActivityViewController`, iPad-də ortadan popover |

```dart
await const ShareSheet().share('Sənə hədiyyə var 🎁', link: Uri.parse('https://qonaqet.az/g/…'));
```

Mətn və link bir mətnə birləşdirilir (link sonda, ayrıca sətirdə): WhatsApp və Telegram onu kliklənən link və
önizləmə ilə göstərir. Hədiyyə linki bearer credential-dır — loglanmır, yalnız istifadəçinin seçdiyi tətbiqə gedir.
