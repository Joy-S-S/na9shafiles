import { runTransaction, doc, serverTimestamp } from 'firebase/firestore';

export async function confirmOrderAndDeductStock(db, orderId, adminUid, adminOverrides = {}) {
  await runTransaction(db, async (transaction) => {
    const orderRef = doc(db, 'orders', orderId);
    const orderSnap = await transaction.get(orderRef);

    if (!orderSnap.exists()) {
      throw new Error('Order does not exist.');
    }

    const orderData = orderSnap.data();
    const currentStatus = orderData.status;

    if (currentStatus !== 'pending_confirmation' && currentStatus !== 'pending_payment_review') {
      throw new Error(`Cannot confirm order. Current status is ${currentStatus}.`);
    }

    const final_subtotal = adminOverrides.final_subtotal ?? orderData.reference_subtotal;
    const final_shipping = adminOverrides.final_shipping ?? orderData.reference_shipping;

    if (typeof final_subtotal !== 'number' || typeof final_shipping !== 'number' ||
        !Number.isFinite(final_subtotal) || !Number.isFinite(final_shipping) ||
        final_subtotal < 0 || final_shipping < 0) {
      throw new Error('Invalid final totals.');
    }

    const final_total = final_subtotal + final_shipping;
    const demands = {};

    if (!Array.isArray(orderData.items)) {
      throw new Error('Order has no items.');
    }

    orderData.items.forEach(item => {
      if (!item.variantId) {
        throw new Error('Order contains invalid variantId.');
      }
      if (typeof item.quantity !== 'number' || !Number.isFinite(item.quantity) || item.quantity <= 0) {
        throw new Error(`Invalid quantity for variant ${item.variantId}.`);
      }
      demands[item.variantId] = (demands[item.variantId] || 0) + item.quantity;
    });

    const varSnaps = {};
    for (const vId of Object.keys(demands)) {
      const varRef = doc(db, 'inventory', vId);
      const snap = await transaction.get(varRef);
      if (!snap.exists()) {
        throw new Error(`Inventory item does not exist: ${vId}`);
      }
      if (snap.data().stock < demands[vId] && snap.data().stock !== -1) {
        throw new Error(`Insufficient stock for variant: ${vId}`);
      }
      varSnaps[vId] = snap;
    }

    for (const vId of Object.keys(demands)) {
      const snap = varSnaps[vId];
      if (snap.data().stock !== -1) {
        const varRef = doc(db, 'inventory', vId);
        const currentStock = snap.data().stock;
        transaction.update(varRef, { 
          stock: currentStock - demands[vId],
          updatedAt: serverTimestamp()
        });
      }
    }

    transaction.update(orderRef, {
      status: 'confirmed',
      final_subtotal,
      final_shipping,
      final_total,
      confirmed_at: serverTimestamp(),
      confirmed_by: adminUid
    });
  });
}

export async function cancelOrderAndRestock(db, orderId, reason) {
  await runTransaction(db, async (transaction) => {
    const orderRef = doc(db, 'orders', orderId);
    const orderSnap = await transaction.get(orderRef);

    if (!orderSnap.exists()) {
      throw new Error('Order does not exist.');
    }

    const orderData = orderSnap.data();
    const currentStatus = orderData.status;
    const cancellableStatuses = ['pending_confirmation', 'pending_payment_review', 'confirmed'];

    if (!cancellableStatuses.includes(currentStatus)) {
      throw new Error(`Order cannot be cancelled. Current status is ${currentStatus}.`);
    }

    if (currentStatus === 'confirmed') {
      const demands = {};
      if (Array.isArray(orderData.items)) {
        orderData.items.forEach(item => {
          if (!item.variantId) {
            throw new Error('Order contains invalid variantId.');
          }
          if (typeof item.quantity !== 'number' || !Number.isFinite(item.quantity) || item.quantity <= 0) {
             throw new Error(`Invalid quantity for variant ${item.variantId}.`);
          }
          demands[item.variantId] = (demands[item.variantId] || 0) + item.quantity;
        });
      }

      const varSnaps = {};
      for (const vId of Object.keys(demands)) {
        const varRef = doc(db, 'inventory', vId);
        varSnaps[vId] = await transaction.get(varRef);
        if (!varSnaps[vId].exists()) {
           throw new Error(`Inventory item does not exist: ${vId}`);
        }
      }

      for (const vId of Object.keys(demands)) {
        const snap = varSnaps[vId];
        if (snap.exists() && snap.data().stock !== -1) {
          const currentStock = snap.data().stock;
          const varRef = doc(db, 'inventory', vId);
          transaction.update(varRef, { 
            stock: currentStock + demands[vId],
            updatedAt: serverTimestamp()
          });
        }
      }
    }

    transaction.update(orderRef, {
      status: 'cancelled',
      cancelled_at: serverTimestamp(),
      cancel_reason: reason || ''
    });
  });
}
