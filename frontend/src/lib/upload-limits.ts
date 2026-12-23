// Leave space for multipart fields below Vercel's default request limit.
export const uploadMB = Number(process.env.NEXT_PUBLIC_UPLOAD_MB || 25);
export const uploadBytes = uploadMB * 1024 * 1024;
export const multipartBytes = uploadBytes + (uploadMB === 4 ? 256 * 1024 : 1024 * 1024);
