export async function uploadPhoto(file: File, business=false) {
  if (file.size > 25_000_000) throw new Error('Choose a photo under 25 MB.');
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error('Unable to read ' + file.name + '. Choose a JPEG, PNG or WebP photo.');
  });
  const body = new FormData();
  try {
    for (const width of [480,960]) {
      const scale = Math.min(1, width / bitmap.width, width * 2 / bitmap.height);
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1,Math.round(bitmap.width * scale));
      canvas.height = Math.max(1,Math.round(bitmap.height * scale));
      canvas.getContext('2d')!.drawImage(bitmap,0,0,canvas.width,canvas.height);
      const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve,'image/webp',.86));
      if (blob?.type !== 'image/webp') throw new Error('This browser cannot convert photos to WebP. Try Chrome or Edge.');
      body.append(String(width),blob,width + '.webp');
    }
  } finally {
    bitmap.close();
  }
  const result = await fetch('/api/community?photo=1'+(business?'&business=1':''),{method:'POST',body});
  const data = await result.json();
  if (!result.ok) throw new Error(data.error || 'Photo upload failed.');
  return data.src as string;
}
