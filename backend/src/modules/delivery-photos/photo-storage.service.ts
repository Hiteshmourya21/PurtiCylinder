import { createHash } from 'node:crypto';
import { HttpStatus, Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { AppException } from '../../common/exceptions/app.exception';

const API = 'https://api.cloudinary.com/v1_1';
const TIMEOUT_MS = 20_000;
/** Most photos that one removal request may name. */
export const REMOVE_BATCH = 100;

export interface StorageUsage {
  /** Everything in the account, also what this app did not put there. */
  storageBytes: number;
  creditsUsed: number;
  creditsLimit: number;
}

const publicId = (id: string) => `delivery-photos/${id}`;

/**
 * Pictures at Cloudinary. They are "authenticated": without a signature from
 * this server nobody can open one. Without the three settings nothing is sent.
 */
@Injectable()
export class PhotoStorageService {
  private readonly logger = new Logger(PhotoStorageService.name);
  private readonly cloudName?: string;
  private readonly apiKey?: string;
  private readonly apiSecret?: string;

  constructor(config: ConfigService) {
    this.cloudName = config.get<string>('cloudinary.cloudName');
    this.apiKey = config.get<string>('cloudinary.apiKey');
    this.apiSecret = config.get<string>('cloudinary.apiSecret');
  }

  get isConfigured(): boolean {
    return !!(this.cloudName && this.apiKey && this.apiSecret);
  }

  /** Returns the size at Cloudinary. */
  async upload(id: string, jpeg: Buffer): Promise<number> {
    const form = new FormData();
    for (const [key, value] of this.sign({ public_id: publicId(id), type: 'authenticated' })) {
      form.append(key, value);
    }
    form.append('file', new Blob([new Uint8Array(jpeg)], { type: 'image/jpeg' }), 'photo.jpg');
    const { bytes } = await this.request<{ bytes?: number }>('image/upload', { method: 'POST', body: form });
    return bytes ?? jpeg.length;
  }

  /** An address that shows the picture until then, and nothing after it. */
  linkUntil(id: string, expiresAt: Date): string {
    const query = this.sign({
      public_id: publicId(id),
      format: 'jpg',
      type: 'authenticated',
      expires_at: Math.floor(expiresAt.getTime() / 1000),
    });
    return `${API}/${this.cloudName}/image/download?${query}`;
  }

  /** At most REMOVE_BATCH. One that is already gone is fine. */
  async remove(ids: string[]): Promise<void> {
    const query = new URLSearchParams(ids.map((id) => ['public_ids[]', publicId(id)]));
    await this.request(`resources/image/authenticated?${query}`, {
      method: 'DELETE',
      headers: this.adminHeaders(),
    });
  }

  /** Null when Cloudinary does not answer, or answers something else. */
  async usage(): Promise<StorageUsage | null> {
    try {
      const { storage, credits } = await this.request<{
        storage?: { usage?: number };
        credits?: { usage?: number; limit?: number };
      }>('usage', { headers: this.adminHeaders() });
      if (typeof credits?.usage !== 'number' || typeof credits.limit !== 'number') return null;
      return { storageBytes: storage?.usage ?? 0, creditsUsed: credits.usage, creditsLimit: credits.limit };
    } catch {
      return null;
    }
  }

  private adminHeaders() {
    return { Authorization: `Basic ${Buffer.from(`${this.apiKey}:${this.apiSecret}`).toString('base64')}` };
  }

  /** Adds the time, the key and the signature. Cloudinary signs the values in the order of their names. */
  private sign(values: Record<string, string | number>): URLSearchParams {
    const signed = { ...values, timestamp: Math.floor(Date.now() / 1000) };
    const text = Object.entries(signed)
      .sort(([a], [b]) => (a < b ? -1 : 1))
      .map(([key, value]) => `${key}=${value}`)
      .join('&');
    const params = new URLSearchParams(Object.entries(signed).map(([key, value]) => [key, String(value)]));
    params.set('signature', createHash('sha1').update(text + this.apiSecret).digest('hex'));
    params.set('api_key', this.apiKey!);
    return params;
  }

  private async request<T>(path: string, init: RequestInit): Promise<T> {
    // Only the first part of the path goes to the log: the rest names photos.
    const name = path.split('?')[0];
    try {
      const response = await fetch(`${API}/${this.cloudName}/${path}`, {
        ...init,
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      if (response.ok) return (await response.json()) as T;
      this.logger.error(
        `Cloudinary ${name}: ${response.status} ${response.headers.get('x-cld-error') ?? ''}`,
      );
    } catch (error) {
      this.logger.error(`Cloudinary ${name}: ${error instanceof Error ? error.message : error}`);
    }
    throw new AppException(
      'PHOTO_STORAGE_UNAVAILABLE',
      'The photo could not be saved. The delivery itself is not affected. Try again.',
      HttpStatus.BAD_GATEWAY,
    );
  }
}
