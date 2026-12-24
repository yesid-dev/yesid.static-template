import type { z } from 'zod';
import { contractFields, type CmsField } from '@yesid/content-contract';

/** The build follows every address in a page, and stops on one it can't read. */
export function readable(address: string): boolean {
  if (!address.trim()) return false;
  try {
    const { pathname, hash } = new URL(address, 'https://site.invalid');
    // The results are used on purpose: the production bundler removes these calls if they aren't, and nothing throws.
    return decodeURI(pathname).length + decodeURIComponent(hash).length > 0;
  } catch {
    return false;
  }
}

const isPicture = (address: string) => readable(address) && /^https?:$/.test(new URL(address, 'https://site.invalid').protocol);

interface Field { readonly widget: string; readonly field?: unknown; readonly fields?: unknown }

function withoutBadPictures(value: unknown, field: Field): unknown {
  if (field.widget === 'image') return typeof value !== 'string' ? value : isPicture(value) ? value.trim() : '';
  if (Array.isArray(value)) return value.map((item) => withoutBadPictures(item, field.field ? field.field as Field : { widget: 'object', fields: field.fields }));
  if (!Array.isArray(field.fields) || !value || typeof value !== 'object') return value;
  const data = value as Record<string, unknown>;
  const own = (field.fields as CmsField[]).filter(({ name }) => name in data);
  return { ...data, ...Object.fromEntries(own.map((child) => [child.name, withoutBadPictures(data[child.name], child)])) };
}

/** Checks a file against its contract. A mistyped picture address counts as no picture, so it can't stop publishing. */
export const readContent = <Contract extends z.ZodObject>(contract: Contract, data: unknown): z.infer<Contract> =>
  withoutBadPictures(contract.parse(data), { widget: 'object', fields: contractFields(contract) }) as z.infer<Contract>;
