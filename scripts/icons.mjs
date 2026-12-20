import sharp from "sharp";
for (const size of [192, 512])
  await sharp(
    Buffer.from(
      '<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 40 40"><rect width="40" height="40" fill="#b1fa52"/><path d="M7 30 17 9h7l10 21h-7l-7-15-7 15zm10 0 3-7 4 7z" fill="#101513"/></svg>',
    ),
  )
    .resize(size)
    .png()
    .toFile("public/aqsa-" + size + ".png");
