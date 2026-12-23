const LONGEST_SIDE = 1280;
const QUALITY = 0.7;

/**
 * A phone photo is 3 to 8 MB. This makes it about 200 KB, so that it goes
 * through on a weak signal. Drawing it again also drops the place and the phone
 * model, which the camera writes into the file. Null: not a readable picture.
 */
export async function shrinkPhoto(file: File): Promise<Blob | null> {
  let image: ImageBitmap;
  try {
    image = await createImageBitmap(file);
  } catch {
    return null;
  }
  const scale = Math.min(1, LONGEST_SIDE / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  canvas.getContext("2d")?.drawImage(image, 0, 0, canvas.width, canvas.height);
  image.close();
  return new Promise((resolve) => canvas.toBlob(resolve, "image/jpeg", QUALITY));
}
