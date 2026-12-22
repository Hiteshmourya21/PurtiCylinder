import { isEmail } from 'class-validator';
import { normalizeEmail, normalizePhone } from '../../common/crypto/pii-cipher';
import { parseCsv } from '../../common/utils/parse-csv.util';

export type RowProblem =
  | 'NAME_MISSING'
  | 'PHONE_MISSING'
  | 'PHONE_INVALID'
  | 'PHONE_REPEATED'
  | 'PHONE_EXISTS'
  | 'EMAIL_INVALID'
  | 'EMAIL_REPEATED'
  | 'EMAIL_EXISTS'
  | 'UDHAR_INVALID'
  | 'TEXT_TOO_LONG'
  | 'TEXT_UNREADABLE'
  | 'NOT_SAVED';

export interface CustomerRow {
  /** Line in the file, as Excel numbers it. */
  line: number;
  name: string;
  /** Ten digits once it is valid, otherwise as typed. */
  phone: string;
  address: string;
  area: string;
  email: string;
  udhar: number;
  problems: RowProblem[];
}

export type Column = 'name' | 'phone' | 'address' | 'area' | 'email' | 'udhar';

export interface CustomerFile {
  rows: CustomerRow[];
  missingColumns: Column[];
  ignoredColumns: string[];
}

const HEADERS: Record<Column, string[]> = {
  name: ['name', 'customer', 'customername', 'fullname', 'नाम', 'ग्राहक'],
  phone: [
    'phone',
    'mobile',
    'mobileno',
    'mobilenumber',
    'phoneno',
    'phonenumber',
    'contact',
    'contactno',
    'मोबाइल',
    'फोन',
    'फ़ोन',
  ],
  address: ['address', 'fulladdress', 'पता'],
  area: ['area', 'locality', 'zone', 'इलाका', 'इलाक़ा', 'क्षेत्र'],
  email: ['email', 'emailid', 'mail', 'ईमेल'],
  udhar: [
    'udhar',
    'balance',
    'due',
    'dues',
    'outstanding',
    'openingbalance',
    'openingudhar',
    'उधार',
    'बकाया',
  ],
};
const MAX_LENGTH = { name: 100, address: 300, area: 60, email: 200 };
const MAX_UDHAR = 1_000_000;

const headerKey = (text: string) => text.toLowerCase().replace(/\(.*?\)|[\s._\-*:/]/g, '');

function readPhone(text: string): string | null {
  // Excel can turn a number into 9876543210.0
  const e164 = normalizePhone(text.replace(/\.0+$/, ''));
  return /^\+91[6-9]\d{9}$/.test(e164 ?? '') ? e164!.slice(3) : null;
}

function readUdhar(text: string): number | null {
  const plain = text.replace(/₹|rs\.?|[,\s]/gi, '');
  if (plain === '' || plain === '-') return 0;
  if (!/^\d+(\.\d{1,2})?$/.test(plain)) return null;
  const amount = Number(plain);
  return amount <= MAX_UDHAR ? amount : null;
}

/** Reads the file and finds every problem that shows without the database. */
export function readCustomers(csv: string): CustomerFile {
  const [header = [], ...lines] = parseCsv(csv);
  const at = {} as Partial<Record<Column, number>>;
  const ignoredColumns: string[] = [];
  header.forEach((title, index) => {
    const column = (Object.keys(HEADERS) as Column[]).find((key) => HEADERS[key].includes(headerKey(title)));
    if (column && at[column] === undefined) at[column] = index;
    else if (title) ignoredColumns.push(title);
  });
  const missingColumns = (['name', 'phone'] as Column[]).filter((column) => at[column] === undefined);
  if (missingColumns.length > 0) return { rows: [], missingColumns, ignoredColumns };

  const phones = new Set<string>();
  const emails = new Set<string>();
  const rows: CustomerRow[] = [];
  lines.forEach((cells, index) => {
    if (cells.every((cell) => cell === '')) return;
    const cell = (column: Column) => (at[column] === undefined ? '' : (cells[at[column]!] ?? ''));
    const problems: RowProblem[] = [];
    const name = cell('name').replace(/\s+/g, ' ');
    const address = cell('address').replace(/\s+/g, ' ');
    const area = cell('area').replace(/\s+/g, ' ');
    const email = normalizeEmail(cell('email')) ?? '';
    const phone = readPhone(cell('phone'));
    const udhar = readUdhar(cell('udhar'));

    if (!name) problems.push('NAME_MISSING');
    if (!cell('phone')) problems.push('PHONE_MISSING');
    else if (!phone) problems.push('PHONE_INVALID');
    else if (phones.has(phone)) problems.push('PHONE_REPEATED');
    if (email && !isEmail(email)) problems.push('EMAIL_INVALID');
    else if (email && emails.has(email)) problems.push('EMAIL_REPEATED');
    if (udhar === null) problems.push('UDHAR_INVALID');
    if (
      name.length > MAX_LENGTH.name ||
      address.length > MAX_LENGTH.address ||
      area.length > MAX_LENGTH.area ||
      email.length > MAX_LENGTH.email
    ) {
      problems.push('TEXT_TOO_LONG');
    }
    // What a file that isn't saved as UTF-8 turns Hindi into.
    if (/\uFFFD|\?{3,}/.test(`${name} ${address} ${area}`)) problems.push('TEXT_UNREADABLE');

    if (phone) phones.add(phone);
    if (email) emails.add(email);
    rows.push({
      line: index + 2,
      name,
      phone: phone ?? cell('phone'),
      address,
      area,
      email,
      udhar: udhar ?? 0,
      problems,
    });
  });
  return { rows, missingColumns, ignoredColumns };
}
