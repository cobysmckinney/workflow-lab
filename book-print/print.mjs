import { DatabaseSync } from 'node:sqlite';
import { createHash } from 'node:crypto';
import { PDFDocument } from 'pdf-lib';

const required = (ok, message) => {
  if (!ok) throw new Error(message);
};

function positive(n) {
  return Number.isSafeInteger(n) && n > 0;
}

async function onePage(bytes, size, label) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  required(doc.getPageCount() === 1, label + ' must contain exactly one page');
  const page = doc.getPage(0);
  const { width, height } = page.getSize();
  required(page.getRotation().angle % 360 === 0, label + ' has rotated artwork');
  required(Math.abs(width - size[0]) < 0.1 && Math.abs(height - size[1]) < 0.1,
    label + ' does not match the template dimensions');
  return doc;
}

// The numbered manifest comes from a known template mapping, never the order
// in which files finished downloading. This example trusts its local PDF inputs.
export async function assemble({ cover, pages }, spec) {
  required(positive(spec.count) && spec.count <= 800, 'Invalid template page count');
  required(pages.length === spec.count, 'Incomplete interior');
  const ordered = [...pages].sort((a,b) => a.number - b.number);
  required(ordered.every((page,i) => page.number === i+1), 'Duplicate or missing page number');
  await onePage(cover, spec.coverSize, 'Cover');
  const dst = await PDFDocument.create({ updateMetadata: false });
  for (const item of ordered) {
    const src = await onePage(item.bytes, spec.pageSize, 'Interior page ' + item.number);
    const [page] = await dst.copyPages(src, [0]);
    dst.addPage(page);
  }
  const interior = await dst.save();
  const digest = createHash('sha256').update(cover).update(interior).digest('hex');
  return { cover, interior, digest, count: ordered.length };
}

// A reference is scoped to a storefront, order and line item. Webhook retries
// might have different event IDs. A changed design never creates a new order.
function reference(o) {
  const ids = [o.store, o.order, o.line];
  required(ids.every(id => typeof id === 'string' && /^[A-Za-z0-9_-]{1,80}$/.test(id)), 'Invalid order reference');
  return ids.join('.');
}

export function queue(filename = ':memory:') {
  const db = new DatabaseSync(filename);
  db.exec("PRAGMA busy_timeout=3000");
  db.exec("CREATE TABLE IF NOT EXISTS jobs (ref TEXT PRIMARY KEY, fingerprint TEXT NOT NULL, state TEXT NOT NULL, remote TEXT, tracking TEXT)");
  const reserve = db.prepare("INSERT INTO jobs(ref,fingerprint,state) VALUES (?,?,'pending') ON CONFLICT(ref) DO NOTHING");
  const read = db.prepare('SELECT * FROM jobs WHERE ref = ?');
  const accept = db.prepare("UPDATE jobs SET remote=?,state='accepted' WHERE ref=? AND state='pending'");
  const ship = db.prepare("UPDATE jobs SET tracking=?,state='shipped' WHERE ref=? AND remote=? AND state='accepted'");
  const state = o => read.get(reference(o)) ?? null;
  return {
    state,
    async process(order, print) {
      if (order.cancelled) return 'cancelled';
      if (order.payment !== 'paid') return 'awaiting-payment';
      if (order.proofRequired && !order.approved) return 'awaiting-approval';
      required(positive(order.quantity), 'Invalid quantity');
      const ref = reference(order);
      const files = await assemble(order.files, order.spec);
      const fingerprint = JSON.stringify([order.quantity, files.digest, order.spec.edition]);
      if (!reserve.run(ref, fingerprint).changes) {
        const previous = read.get(ref);
        if (previous.fingerprint !== fingerprint) return 'review-change';
        return previous.state === 'pending' ? 'reconcile' : 'duplicate';
      }
      // Commit before the network boundary. On an uncertain outcome leave
      // the reservation in place. An operator must reconcile it before retry.
      try {
        const id = await print({ ref, quantity: order.quantity, ...files });
        if (typeof id !== 'string' || !id.trim()) return 'reconcile';
        accept.run(id,ref);
        return 'accepted';
      } catch { return 'reconcile'; }
    },
    shipment(order, remoteId, tracking) {
      required(typeof tracking === 'string' && !!tracking.trim(), 'Missing tracking');
      return !!ship.run(tracking,reference(order),remoteId).changes;
    },
    close: () => db.close()
  };
}
