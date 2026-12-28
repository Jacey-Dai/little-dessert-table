# 新增甜品素材

本次新增素材使用内置 imagegen 生成，经过裁切与 WebP 格式转换用于网页。沿用既有素材的俯视手绘烘焙质感。

## 华夫饼

文件为 `waffle.webp`。参考素材为已有 `toast.webp`。

生成提示词为以下两段的拼接。

> Use case: stylized-concept. Asset type: transparent isolated sprite for the existing Little Dessert Table browser game. Match the reference toast's warm delicate hand-painted watercolor/gouache cookbook texture, moderately simplified realistic proportions, subtle rough painted edges. Exact straight overhead top view, isolated single object centered with generous transparent margins. Warm golden baked colors, subtle top-left illumination. No plate, props, text, faces, or dramatic shadows.
>
> One bare square Belgian waffle with rounded corners and a clearly recognizable 4 by 4 recessed baked waffle grid. No toppings, no syrup.

## 可颂

文件为 `croissant.webp`。生成时共用上方第一段，并拼接以下内容。

> One bare golden crescent croissant from directly overhead, crisp layered laminated pastry ridges, gently curved crescent silhouette, no toppings.

在生成图上使用以下编辑提示词。

> Edit target is the provided pastry image. Remove the orange/brown glow and all surrounding shadows completely. The exact pastry silhouette must be cleanly isolated on completely transparent background. Keep the pastry artwork, top-down view, painted texture, golden color unchanged. No ambient glow, shadow, haze or pixels outside the actual pastry. Centered single clean game sprite.

## 水果挞

文件为 `tart.webp`，采用以下提示词重新生成的素材。

> A clean transparent-background flat handpainted watercolor food sticker of a circular custard tart shell, empty pale vanilla filling and golden fluted pastry rim. Single object fills 85% of frame, straight overhead view. Warm golden brown with delicate visible painted texture, sophisticated human cookbook illustration. This is a tightly cut-out sticker. The empty space is entirely transparent. No glow, drop shadow, ambient lighting, colored mist, plate or background of any kind. No text. Only opaque pastry and fully transparent surrounding area.
