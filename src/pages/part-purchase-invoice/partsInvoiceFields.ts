// Business-field inventory from approved FPD; missing view mappings remain read-only.
export const invoiceFields = [
  {
    "name": "Document Number",
    "context": "Shared/Header",
    "required": "Y after Save",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Header",
    "matrixMapped": true
  },
  {
    "name": "Document Date",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "System business date, read-only on Add and saved view; no manual override",
    "placement": "Header",
    "matrixMapped": true
  },
  {
    "name": "Invoice Date",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Document Status",
    "context": "Shared/Header",
    "required": "Y after Save",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Header",
    "matrixMapped": true
  },
  {
    "name": "Payment Status",
    "context": "Shared/Header",
    "required": "Y after Save",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Source Document Type",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "Authorized Add only; one source type; clear dependent lines with confirmation; locked after Save",
    "placement": "Header",
    "matrixMapped": true
  },
  {
    "name": "Source Document Reference",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Authorized Add only; one source type; clear dependent lines with confirmation; locked after Save",
    "placement": "Header",
    "matrixMapped": true
  },
  {
    "name": "Source Document Count",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Source Precedence Indicator",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Organisation Name",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Branch Name",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "Authorized Add only when Direct or explicit configuration allows selection; protected when inherited from source; locked after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Created By",
    "context": "Shared/Header",
    "required": "Y after Save",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Created Date-Time",
    "context": "Shared/Header",
    "required": "Y after Save",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "Authorized Add only when Direct or explicit configuration allows selection; protected when inherited from source; locked after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier Code / Number",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier Tax Registration / GSTIN",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier Address",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier Contact Details",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier Invoice Number",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier Invoice Date",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier Invoice Attachment",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Separate Add/Remove permission before Save; no saved edit",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Place of Supply",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Currency",
    "context": "Shared/Header",
    "required": "Y where commercial values exist",
    "editing": "Authorized Add only when Direct or explicit configuration allows selection; protected when inherited from source; locked after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Exchange Rate",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Base Currency",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Payment Mode",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Payment Method",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Payment Terms",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Due Date",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Debit Note Reference",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Credit Note Reference",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Header Charges",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Header Discount",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Tax Summary",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Gross Amount",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "System-calculated read-only in Add and saved view; no manual amount override",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Total Discount",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "System-calculated read-only in Add and saved view; no manual amount override",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Total Charges",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "System-calculated read-only in Add and saved view; no manual amount override",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Taxable Amount",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Total Tax Amount",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "System-calculated read-only in Add and saved view; no manual amount override",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Round-off Amount",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Grand Total",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "System-calculated read-only in Add and saved view; no manual amount override",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Base Currency Grand Total",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "System-calculated read-only in Add and saved view; no manual amount override",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Paid Amount",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Balance Amount",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Inventory Impact Required",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Inventory Impact Status",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Inventory Reference Summary",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Warning Acknowledgement Status",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Warning Acknowledgement Details",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Purchase Return Requisition Reference Summary",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Purchase Return Reference Summary",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Header Remarks",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Attachment",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Version / Idempotency Key",
    "context": "Shared/Header",
    "required": "Y system",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Last Updated By",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Last Updated Date-Time",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Audit Reference",
    "context": "Shared/Header",
    "required": "Y after Save",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Line Number",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Status",
    "context": "Shared/Line",
    "required": "Y after Save",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Origin",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "System-assigned source-derived or Direct classification; read-only in all views",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Source Document Number",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Source Document Line Reference",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Source Document Date",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Source Quantity",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Already Invoiced Quantity",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Remaining Quantity",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Product Code",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "Authorized Add only when Direct or explicit configuration allows selection; protected when inherited from source; locked after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Product Name",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Product Description",
    "context": "Shared/Line",
    "required": "N",
    "editing": "Read-only when source-derived; Add edit only where explicit configuration permits; locked after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Product Type",
    "context": "Shared/Line",
    "required": "N",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "UOM",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "Authorized Add only when Direct or explicit configuration allows selection; protected when inherited from source; locked after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Accepted Qty / Invoice Qty",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "Authorized Add only; source remaining and positive-quantity validation; locked after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Purchase Rate / Rate",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Discount %",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Discount Amount",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Gross Amount",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "System-calculated read-only in Add and saved view; no manual amount override",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Charges",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Taxable Amount",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Tax Code / Tax Group",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Tax Rate",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Tax Amount",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Total Amount",
    "context": "Shared/Line",
    "required": "Y",
    "editing": "System-calculated read-only in Add and saved view; no manual amount override",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Warehouse",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Source-derived read-only; authorized Add selection only for published Invoice-first stock-owner path; saved view read-only",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Storage Location",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Source-derived read-only; authorized Add selection only for published Invoice-first stock-owner path; saved view read-only",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Batch Number",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Source-derived read-only; authorized identity capture only if tracked and Invoice is verified first stock owner; saved view read-only",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Serial Number",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Source-derived read-only; authorized identity capture only if tracked and Invoice is verified first stock owner; saved view read-only",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Inventory Impact Line Flag",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Inventory Line Reference",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Source Inventory Impact Indicator",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Returnable Quantity",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Already Requested Quantity",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Already Returned Quantity",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Purchase Return Requisition Line Reference",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Purchase Return Line Reference",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Remarks",
    "context": "Shared/Line",
    "required": "N",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Attachment",
    "context": "Shared/Line",
    "required": "N",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Is Deleted / Excluded Before Save",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Version / Source Version",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Line Audit Reference",
    "context": "Shared/Line",
    "required": "Y after Save",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Business Unit",
    "context": "Shared/Header",
    "required": "Y",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "Supplier Invoice Amount",
    "context": "Shared/Header",
    "required": "N",
    "editing": "Authorized Add only, when applicable source/configuration permits; read-only after Save",
    "placement": "Amount drawer / Commercial context",
    "matrixMapped": true
  },
  {
    "name": "Customer GST Number",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "No entry until verified payable-tax mapping; not a Sales/customer identity assumption",
    "placement": "General Details",
    "matrixMapped": true
  },
  {
    "name": "ITC Type",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "ITC Percentage",
    "context": "Shared/Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Product Details / Line-details",
    "matrixMapped": true
  },
  {
    "name": "Technical Posting Status",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Tax Adjustment Required",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Commercial Adjustment Required",
    "context": "Shared/Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "References / History (read-only)",
    "matrixMapped": true
  },
  {
    "name": "Adjustment Reference",
    "context": "Header",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Document Number",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Line Reference",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Product Status",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Product Availability Status",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Next Transaction Eligibility",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Receipt Supplier Invoice Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Receipt Already Received Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Receipt Received Qty",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Receipt/Inspection Damage Qty",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Receipt/Inspection Shortage Qty",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Receipt/Inspection Excess Qty",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Hold Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Rejected Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Return Recommended Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Inspection Pending Decision Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "Ordered Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  },
  {
    "name": "PO Cancelled Quantity",
    "context": "Line",
    "required": "Conditional",
    "editing": "Read-only; any downstream update belongs to the owning module",
    "placement": "Line-details / References (mapping gate; read-only)",
    "matrixMapped": false
  }
] as const;
export type InvoiceFieldName = typeof invoiceFields[number]["name"];
