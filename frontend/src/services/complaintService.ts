export interface CreateComplaintInput {
  name: string;
  phone: string;
  orderId?: string;
  category?: string;
  details: string;
}

export interface ComplaintRecord {
  id: string;
  name: string;
  phone: string;
  orderId?: string;
  category?: string;
  details: string;
  createdAt: string;
  storageMode: 'remote' | 'local';
}

const COMPLAINTS_STORAGE_KEY = 'shag_demo_complaints_v1';

function readStoredComplaints(): ComplaintRecord[] {
  try {
    const raw = localStorage.getItem(COMPLAINTS_STORAGE_KEY);
    if (!raw) return [];
    const parsed: unknown = JSON.parse(raw);
    return Array.isArray(parsed) ? (parsed as ComplaintRecord[]) : [];
  } catch {
    return [];
  }
}

function writeStoredComplaints(records: ComplaintRecord[]): void {
  localStorage.setItem(COMPLAINTS_STORAGE_KEY, JSON.stringify(records));
}

function randomDigits(count: number): string {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const buf = new Uint32Array(1);
    crypto.getRandomValues(buf);
    const max = 10 ** count;
    const min = 10 ** (count - 1);
    return String(min + (buf[0] % (max - min)));
  }
  const min = 10 ** (count - 1);
  return String(Math.floor(min + Math.random() * 9 * min));
}

function generateUniqueComplaintId(existing: ComplaintRecord[]): string {
  const existingIds = new Set(existing.map((c) => c.id.trim().toUpperCase()));
  for (let i = 0; i < 20; i += 1) {
    const candidate = `CMP-${randomDigits(5)}`;
    if (!existingIds.has(candidate)) {
      return candidate;
    }
  }
  return `CMP-${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

export function countPhoneDigits(value: string): number {
  return value.replace(/\D/g, '').length;
}

export async function submitComplaint(
  input: CreateComplaintInput,
): Promise<ComplaintRecord> {
  const name = input.name.trim();
  const phone = input.phone.trim();
  const orderId = input.orderId?.trim() || undefined;
  const category = input.category?.trim() || undefined;
  const details = input.details.trim();

  if (!name) {
    throw new Error('Please enter your full name.');
  }
  if (!phone || countPhoneDigits(phone) < 7) {
    throw new Error('Please enter a valid phone number (at least 7 digits).');
  }
  if (!details || details.length < 10) {
    throw new Error('Please describe your complaint (at least 10 characters).');
  }

  const complaintEndpoint =
    (import.meta.env.VITE_COMPLAINT_ENDPOINT as string | undefined)?.trim() ?? '';

  if (complaintEndpoint) {
    const response = await fetch(complaintEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, phone, orderId, category, details }),
    });

    if (!response.ok) {
      throw new Error(
        `Unable to submit your complaint right now (server status ${response.status}). Please try again.`,
      );
    }

    let remoteId: string | undefined;
    try {
      const payload = (await response.json()) as { id?: string; referenceId?: string };
      remoteId = payload.referenceId || payload.id;
    } catch {
      remoteId = undefined;
    }

    const existing = readStoredComplaints();
    return {
      id: remoteId?.trim() || generateUniqueComplaintId(existing),
      name,
      phone,
      orderId,
      category,
      details,
      createdAt: new Date().toISOString(),
      storageMode: 'remote',
    };
  }

  const existing = readStoredComplaints();
  const record: ComplaintRecord = {
    id: generateUniqueComplaintId(existing),
    name,
    phone,
    orderId,
    category,
    details,
    createdAt: new Date().toISOString(),
    storageMode: 'local',
  };

  try {
    writeStoredComplaints([record, ...existing]);
  } catch {
    throw new Error(
      'Could not save your complaint due to browser storage restrictions. Please try again.',
    );
  }

  return record;
}

export async function getComplaints(): Promise<ComplaintRecord[]> {
  return readStoredComplaints();
}
