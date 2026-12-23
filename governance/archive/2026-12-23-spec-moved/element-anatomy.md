# element-anatomy.spec.md 搬出的原文(2026-12-23 規格整理)

> 紀錄,不是規則。這裡是從 `packages/design-system/src/patterns/element-anatomy/element-anatomy.spec.md` 逐字搬出來的經過、量測、使用者原話與當時的寫法;現行規則只看規格。每一件的第一行寫規則留在規格的哪一段。

## 容器內距的六家數值(沒有一手連結)

規則留在 `element-anatomy.spec.md`「視覺容器 breathing invariant(DS-wide canonical · 2026-04-22)」。

**世界級對照**(DS-wide 共識): <!-- @benchmark-unverified -->
- Material Design 3:`<mat-card-content>` 16dp / `<mat-dialog-content>` 24dp / Drawer section padding
- Polaris(Shopify):`<Page>` 16-20px / `<Card>` 16-20px / `<Modal>` 20px
- Atlassian:`<Box padding="space.200">` / `<ModalBody>` 24px / Drawer body padding
- Ant Design:`<Modal.Body>` 24px / `<Card.Meta>` inner padding
- Apple HIG:Inset Grouped list group 16pt inset / Card 內容 16pt
- Carbon(IBM):Tile / Modal 內容 16-32px padding

無反例 — 6 家一致在 chrome 層提供 inner padding 當 SSOT。
