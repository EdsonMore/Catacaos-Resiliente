import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { supabase } from '@/lib/supabase';
import { generateUUID } from './uuid';

// Con señal débil una foto de 5 MB no sube; una de 200 KB sí. Se reduce el ancho y la calidad por
// pasos hasta quedar bajo el objetivo. El último paso se acepta aunque lo supere.
const OBJETIVO_BYTES = 200_000;
const PASOS = [
  { width: 1280, compress: 0.5 },
  { width: 1024, compress: 0.4 },
  { width: 800, compress: 0.35 },
  { width: 640, compress: 0.3 },
];

export async function compressForUpload(uri: string): Promise<{ uri: string; bytes: ArrayBuffer }> {
  const original = await ImageManipulator.manipulate(uri).renderAsync();
  let ultimo: { uri: string; bytes: ArrayBuffer } | null = null;
  for (const paso of PASOS) {
    // Nunca se agranda: si la foto ya es más angosta, solo se recomprime.
    const ctx = ImageManipulator.manipulate(uri);
    if (original.width > paso.width) ctx.resize({ width: paso.width, height: null });
    const out = await (await ctx.renderAsync()).saveAsync({ compress: paso.compress, format: SaveFormat.JPEG });
    const bytes = await (await fetch(out.uri)).arrayBuffer();
    ultimo = { uri: out.uri, bytes };
    if (bytes.byteLength <= OBJETIVO_BYTES) break;
  }
  return ultimo!;
}

/** Comprime y sube a un bucket, en la carpeta del vecino. Devuelve la ruta dentro del bucket. */
export async function uploadCompressed(bucket: 'pet-photos' | 'report-photos' | 'avatars', uri: string, userId: string): Promise<string> {
  const { bytes } = await compressForUpload(uri);
  const path = `${userId}/${generateUUID()}.jpg`;
  const { error } = await supabase.storage.from(bucket).upload(path, bytes, { contentType: 'image/jpeg' });
  if (error) throw new Error('No se pudo subir la foto');
  return path;
}
