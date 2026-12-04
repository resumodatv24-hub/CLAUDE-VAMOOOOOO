package com.chartmaker.mobile;

import android.content.Context;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.os.Handler;
import android.os.Looper;
import android.util.LruCache;
import android.widget.ImageView;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;

/** Cover image helpers: downscaled decoding (low RAM) and a tiny thumbnail cache. */
public final class Images {
    private Images() {}

    private static final LruCache<String, Bitmap> CACHE = new LruCache<String, Bitmap>(3 * 1024 * 1024) {
        @Override protected int sizeOf(String k, Bitmap b) { return b.getByteCount(); }
    };
    private static final Handler MAIN = new Handler(Looper.getMainLooper());

    /** Decodes an image picked by the user to a JPEG no larger than maxPx (for storing as cover). */
    public static byte[] coverJpeg(Context c, Uri uri, int maxPx) throws Exception {
        BitmapFactory.Options o = new BitmapFactory.Options();
        o.inJustDecodeBounds = true;
        InputStream in = Io.open(c, uri);
        BitmapFactory.decodeStream(in, null, o);
        in.close();
        if (o.outWidth <= 0) throw new Exception("Imagem inválida ou formato não suportado");
        int sample = 1;
        while (o.outWidth / (sample * 2) >= maxPx && o.outHeight / (sample * 2) >= maxPx) sample *= 2;
        BitmapFactory.Options o2 = new BitmapFactory.Options();
        o2.inSampleSize = sample;
        in = Io.open(c, uri);
        Bitmap b = BitmapFactory.decodeStream(in, null, o2);
        in.close();
        if (b == null) throw new Exception("Não foi possível ler a imagem");
        float scale = Math.min(1f, maxPx / (float) Math.max(b.getWidth(), b.getHeight()));
        if (scale < 1f) {
            Bitmap s = Bitmap.createScaledBitmap(b, Math.round(b.getWidth() * scale), Math.round(b.getHeight() * scale), true);
            if (s != b) b.recycle();
            b = s;
        }
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        b.compress(Bitmap.CompressFormat.JPEG, 85, bo);
        b.recycle();
        return bo.toByteArray();
    }

    /** Loads a thumbnail asynchronously into the view. */
    public static void thumb(final File f, final ImageView v, final int px) {
        final String key = f.getAbsolutePath() + ":" + px + ":" + f.lastModified();
        Bitmap cached = CACHE.get(key);
        v.setTag(key);
        if (cached != null) { v.setImageBitmap(cached); return; }
        new Thread(new Runnable() {
            @Override public void run() {
                try {
                    BitmapFactory.Options o = new BitmapFactory.Options();
                    o.inJustDecodeBounds = true;
                    BitmapFactory.decodeFile(f.getAbsolutePath(), o);
                    int sample = 1;
                    while (o.outWidth / (sample * 2) >= px && o.outHeight / (sample * 2) >= px) sample *= 2;
                    BitmapFactory.Options o2 = new BitmapFactory.Options();
                    o2.inSampleSize = sample;
                    final Bitmap b = BitmapFactory.decodeFile(f.getAbsolutePath(), o2);
                    if (b == null) return;
                    CACHE.put(key, b);
                    MAIN.post(new Runnable() { @Override public void run() { if (key.equals(v.getTag())) v.setImageBitmap(b); } });
                } catch (Throwable ignored) { }
            }
        }).start();
    }
}
