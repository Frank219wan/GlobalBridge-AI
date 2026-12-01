// Projection used by the local integration server. The team catalogue is not connected yet.
export function quoteDefaults(record) {
  const purchase = record.fields.quantity;
  const confirmed = record.status === 'confirmed' && ['accepted', 'edited'].includes(purchase.resolution);
  const quantity = confirmed ? purchase.value : null;
  const unit = confirmed ? purchase.unit : null;
  const missingFields = ['companyId', 'unitPrice', 'currency'];
  if (quantity === null) missingFields.push('quantity');
  if (unit === null) missingFields.push('unit');
  return {
    inquiryId: record.id, version: record.version, customerId: record.customerId, productId: record.productId,
    quantity, unit, companyId: null, unitPrice: null, currency: null, missingFields,
  };
}
