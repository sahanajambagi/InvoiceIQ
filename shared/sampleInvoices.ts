import type { SampleInvoice } from './types.ts';

/**
 * 15 realistic test-data sample invoices spanning varied industries,
 * currencies (INR, USD, EUR, GBP, AED), formatting styles, and intentional
 * financial mismatches or missing fields for validation and accuracy testing.
 *
 * NOTE: Every record here is synthetic TEST DATA created strictly for testing.
 */
export const SAMPLE_INVOICES: SampleInvoice[] = [
  {
    id: 'sample-01',
    title: 'Bharat CloudTech Services — GST Tax Invoice',
    category: 'Cloud & IT Services',
    layout_style: 'corporate_gst',
    expected_issue: 'valid',
    issue_summary: 'All line items, subtotal, IGST (18%), and grand total match.',
    is_test_data: true,
    raw_text: `TEST DATA - SAMPLE TAX INVOICE
================================================================
BHARAT CLOUDTECH SOLUTIONS PVT LTD
42 Residency Road, Ashok Nagar, Bengaluru 560025
GSTIN: 29AABCB1234F1Z5

TAX INVOICE #: BCT/2026/0841
Invoice Date: 2026-10-14
Due Date: 2026-11-13
Payment Terms: Net 30 Days
Currency: INR

Description                          Qty     Rate       Amount
----------------------------------------------------------------
Managed Kubernetes Cluster            2    12500.00   25000.00
Automated Offsite Backup (2TB)        1     4500.00    4500.00
24x7 SRE Incident Retainer            1    15000.00   15000.00
----------------------------------------------------------------
Subtotal:                                             44500.00
IGST (18%):                                            8010.00
Grand Total (INR):                                    52510.00
================================================================`,
    ground_truth: {
      vendor_name: 'Bharat CloudTech Solutions Pvt Ltd',
      vendor_address: '42 Residency Road, Ashok Nagar, Bengaluru 560025',
      invoice_number: 'BCT/2026/0841',
      invoice_date: '2026-10-14',
      due_date: '2026-11-13',
      currency: 'INR',
      line_items: [
        { description: 'Managed Kubernetes Cluster', quantity: 2, unit_price: 12500.0, line_total: 25000.0 },
        { description: 'Automated Offsite Backup (2TB)', quantity: 1, unit_price: 4500.0, line_total: 4500.0 },
        { description: '24x7 SRE Incident Retainer', quantity: 1, unit_price: 15000.0, line_total: 15000.0 },
      ],
      subtotal: 44500.0,
      tax_amount: 8010.0,
      discount: null,
      grand_total: 52510.0,
      payment_terms: 'Net 30 Days',
      missing_fields: [],
      confidence: 0.98,
    },
  },
  {
    id: 'sample-02',
    title: 'FreshMart Superstore — Retail POS Receipt',
    category: 'Retail Grocery',
    layout_style: 'thermal_pos',
    expected_issue: 'valid',
    issue_summary: 'Valid thermal POS receipt with 4 items, discount, and GST.',
    is_test_data: true,
    raw_text: `TEST DATA - RETAIL RECEIPT
*** FRESHMART SUPERSTORE ***
MG Road Branch, Pune 411001
Receipt No: FM-992104
Date: 2026-11-02
Currency: INR
------------------------------------
Organic Basmati Rice 5kg  2 x 620.00  = 1240.00
Cold Pressed Olive Oil    1 x 890.00  =  890.00
Almond Milk Unsweetened   3 x 210.00  =  630.00
Whole Wheat Sourdough     2 x  95.00  =  190.00
------------------------------------
Subtotal:                               2950.00
Loyalty Discount:                       -150.00
GST (5%):                                140.00
TOTAL PAID:                             2940.00
Thank you for shopping with FreshMart!`,
    ground_truth: {
      vendor_name: 'FreshMart Superstore',
      vendor_address: 'MG Road Branch, Pune 411001',
      invoice_number: 'FM-992104',
      invoice_date: '2026-11-02',
      due_date: null,
      currency: 'INR',
      line_items: [
        { description: 'Organic Basmati Rice 5kg', quantity: 2, unit_price: 620.0, line_total: 1240.0 },
        { description: 'Cold Pressed Olive Oil', quantity: 1, unit_price: 890.0, line_total: 890.0 },
        { description: 'Almond Milk Unsweetened', quantity: 3, unit_price: 210.0, line_total: 630.0 },
        { description: 'Whole Wheat Sourdough', quantity: 2, unit_price: 95.0, line_total: 190.0 },
      ],
      subtotal: 2950.0,
      tax_amount: 140.0,
      discount: 150.0,
      grand_total: 2940.0,
      payment_terms: null,
      missing_fields: ['due_date', 'payment_terms'],
      confidence: 0.94,
    },
  },
  {
    id: 'sample-03',
    title: 'Northstar Telemetry Inc. — SaaS Annual Billing',
    category: 'Enterprise Software',
    layout_style: 'saas_modern',
    expected_issue: 'grand_total_mismatch',
    issue_summary: 'Grand total printed as $2,650.00 instead of expected $2,535.00.',
    is_test_data: true,
    raw_text: `TEST DATA - SAAS INVOICE
Northstar Telemetry Inc.
548 Market St, San Francisco, CA 94104
Invoice #: NST-2026-4410
Issued: 2026-09-20   |   Due: 2026-10-20
Terms: Net 30   |   Currency: USD

ITEMIZED CHARGES
1. Enterprise Workspace Seats | Qty: 15 | Unit: $120.00 | Total: $1,800.00
2. High-Frequency Log Retention | Qty: 1 | Unit: $500.00 | Total: $500.00

Subtotal: $2,300.00
Promotional Credit (Discount): $100.00
Sales Tax (14.56%): $335.00
Amount Due (Grand Total): $2,650.00`,
    ground_truth: {
      vendor_name: 'Northstar Telemetry Inc.',
      vendor_address: '548 Market St, San Francisco, CA 94104',
      invoice_number: 'NST-2026-4410',
      invoice_date: '2026-09-20',
      due_date: '2026-10-20',
      currency: 'USD',
      line_items: [
        { description: 'Enterprise Workspace Seats', quantity: 15, unit_price: 120.0, line_total: 1800.0 },
        { description: 'High-Frequency Log Retention', quantity: 1, unit_price: 500.0, line_total: 500.0 },
      ],
      subtotal: 2300.0,
      tax_amount: 335.0,
      discount: 100.0,
      grand_total: 2650.0,
      payment_terms: 'Net 30',
      missing_fields: [],
      confidence: 0.96,
    },
  },
  {
    id: 'sample-04',
    title: 'Kaveri Industrial Fasteners — Subtotal Error',
    category: 'Manufacturing Supply',
    layout_style: 'wholesale_ledger',
    expected_issue: 'subtotal_mismatch',
    issue_summary: 'Line items sum to INR 18,400.00, but printed subtotal is INR 17,900.00.',
    is_test_data: true,
    raw_text: `TEST DATA - WHOLESALE SUPPLY INVOICE
KAVERI INDUSTRIAL FASTENERS
Plot 19, Peenya Industrial Area Phase II, Bengaluru 560058
Invoice Number: KIF-8832
Invoice Date: 2026-10-25
Due Date: 2026-11-24
Payment Terms: Net 30
Currency: INR

SL  Item Description                 Qty    Unit Price    Line Total
01  SS304 Hex Bolt M12x50 (Box)       20       320.00       6400.00
02  Heavy Duty Spring Washer (Pack)   40       150.00       6000.00
03  Torque Calibration Wrench          4      1500.00       6000.00

Subtotal:                                                  17900.00
CGST + SGST (18%):                                          3222.00
Grand Total:                                               21122.00`,
    ground_truth: {
      vendor_name: 'Kaveri Industrial Fasteners',
      vendor_address: 'Plot 19, Peenya Industrial Area Phase II, Bengaluru 560058',
      invoice_number: 'KIF-8832',
      invoice_date: '2026-10-25',
      due_date: '2026-11-24',
      currency: 'INR',
      line_items: [
        { description: 'SS304 Hex Bolt M12x50 (Box)', quantity: 20, unit_price: 320.0, line_total: 6400.0 },
        { description: 'Heavy Duty Spring Washer (Pack)', quantity: 40, unit_price: 150.0, line_total: 6000.0 },
        { description: 'Torque Calibration Wrench', quantity: 4, unit_price: 1500.0, line_total: 6000.0 },
      ],
      subtotal: 17900.0,
      tax_amount: 3222.0,
      discount: null,
      grand_total: 21122.0,
      payment_terms: 'Net 30',
      missing_fields: [],
      confidence: 0.96,
    },
  },
  {
    id: 'sample-05',
    title: 'Aarav Design Studio — Missing Critical Fields',
    category: 'Freelance Consulting',
    layout_style: 'freelance_minimal',
    expected_issue: 'missing_fields',
    issue_summary: 'Missing invoice number, vendor address, and invoice date.',
    is_test_data: true,
    raw_text: `TEST DATA - CONSULTING STATEMENT
Aarav Design Studio
UI/UX Prototyping & Accessibility Audit

Billed Services (Currency: INR):
- Mobile App Wireframe Sprint (20 hrs @ 1800.00/hr): 36000.00
- Design System Token Handoff (1 lot @ 14000.00): 14000.00

Subtotal: 50000.00
GST (18%): 9000.00
Grand Total: 59000.00
Payment Terms: Due upon receipt`,
    ground_truth: {
      vendor_name: 'Aarav Design Studio',
      vendor_address: null,
      invoice_number: null,
      invoice_date: null,
      due_date: null,
      currency: 'INR',
      line_items: [
        { description: 'Mobile App Wireframe Sprint', quantity: 20, unit_price: 1800.0, line_total: 36000.0 },
        { description: 'Design System Token Handoff', quantity: 1, unit_price: 14000.0, line_total: 14000.0 },
      ],
      subtotal: 50000.0,
      tax_amount: 9000.0,
      discount: null,
      grand_total: 59000.0,
      payment_terms: 'Due upon receipt',
      missing_fields: ['vendor_address', 'invoice_number', 'invoice_date', 'due_date'],
      confidence: 0.91,
    },
  },
  {
    id: 'sample-06',
    title: 'EuroCargo Logistics GmbH — Line Item Math Error',
    category: 'Freight & Shipping',
    layout_style: 'freight_bill',
    expected_issue: 'line_item_mismatch',
    issue_summary: 'Line 2 shows 6 × EUR 145.00 = EUR 920.00 (should be EUR 870.00).',
    is_test_data: true,
    raw_text: `TEST DATA - FREIGHT WAYBILL INVOICE
EuroCargo Logistics GmbH
Hafenstrasse 88, 20457 Hamburg, Germany
Invoice ID: ECL-DE-77491
Date of Issue: 2026-10-08
Payment Due: 2026-11-07
Terms: Net 30 Days
Currency: EUR

Freight Services Breakdown:
1) Air Freight Express Pallet | Qty: 3 | Unit Price: 420.00 | Line Total: 1260.00
2) Cold-Chain Handling Fee   | Qty: 6 | Unit Price: 145.00 | Line Total: 920.00
3) Customs Clearance Filing  | Qty: 1 | Unit Price: 180.00 | Line Total: 180.00

Subtotal: 2360.00 EUR
VAT (19%): 448.40 EUR
Grand Total: 2808.40 EUR`,
    ground_truth: {
      vendor_name: 'EuroCargo Logistics GmbH',
      vendor_address: 'Hafenstrasse 88, 20457 Hamburg, Germany',
      invoice_number: 'ECL-DE-77491',
      invoice_date: '2026-10-08',
      due_date: '2026-11-07',
      currency: 'EUR',
      line_items: [
        { description: 'Air Freight Express Pallet', quantity: 3, unit_price: 420.0, line_total: 1260.0 },
        { description: 'Cold-Chain Handling Fee', quantity: 6, unit_price: 145.0, line_total: 920.0 },
        { description: 'Customs Clearance Filing', quantity: 1, unit_price: 180.0, line_total: 180.0 },
      ],
      subtotal: 2360.0,
      tax_amount: 448.4,
      discount: null,
      grand_total: 2808.4,
      payment_terms: 'Net 30 Days',
      missing_fields: [],
      confidence: 0.96,
    },
  },
  {
    id: 'sample-07',
    title: 'Apex Medical Diagnostics — Valid Clinic Invoice',
    category: 'Healthcare',
    layout_style: 'corporate_gst',
    expected_issue: 'valid',
    issue_summary: 'Valid tax-exempt medical invoice with 3 diagnostic line items.',
    is_test_data: true,
    raw_text: `TEST DATA - DIAGNOSTIC BILL
APEX MEDICAL DIAGNOSTICS CENTRE
14 Park Street, Kolkata 700016
Bill No: AMD-2026-3109
Bill Date: 2026-11-05
Currency: INR
Payment Terms: Paid at Counter

Test Description                    Qty    Unit Fee    Total
-------------------------------------------------------------
Complete Blood Count (CBC)           1      550.00     550.00
Lipid Profile Panel                  1     1200.00    1200.00
Vitamin D3 Assay                     2      950.00    1900.00
-------------------------------------------------------------
Subtotal:                                             3650.00
Tax (Exempt Healthcare):                                 0.00
Senior Citizen Discount:                               250.00
Grand Total:                                          3400.00`,
    ground_truth: {
      vendor_name: 'Apex Medical Diagnostics Centre',
      vendor_address: '14 Park Street, Kolkata 700016',
      invoice_number: 'AMD-2026-3109',
      invoice_date: '2026-11-05',
      due_date: null,
      currency: 'INR',
      line_items: [
        { description: 'Complete Blood Count (CBC)', quantity: 1, unit_price: 550.0, line_total: 550.0 },
        { description: 'Lipid Profile Panel', quantity: 1, unit_price: 1200.0, line_total: 1200.0 },
        { description: 'Vitamin D3 Assay', quantity: 2, unit_price: 950.0, line_total: 1900.0 },
      ],
      subtotal: 3650.0,
      tax_amount: 0.0,
      discount: 250.0,
      grand_total: 3400.0,
      payment_terms: 'Paid at Counter',
      missing_fields: ['due_date'],
      confidence: 0.97,
    },
  },
  {
    id: 'sample-08',
    title: 'Thames Office Outfitters Ltd — Valid UK Invoice',
    category: 'Office Equipment',
    layout_style: 'saas_modern',
    expected_issue: 'valid',
    issue_summary: 'Valid GBP invoice with 20% UK VAT and Net 15 terms.',
    is_test_data: true,
    raw_text: `TEST DATA - COMMERCIAL INVOICE
Thames Office Outfitters Ltd
22 Bishopsgate, London EC2N 4BQ, United Kingdom
Invoice No: TOO-UK-5508
Invoice Date: 2026-10-19
Due Date: 2026-11-03
Payment Terms: Net 15
Currency: GBP

Line Items:
- Ergonomic Mesh Task Chair | Qty: 5 | Price: 240.00 | Total: 1200.00
- Dual Monitor Gas Arm      | Qty: 5 | Price: 85.00  | Total: 425.00

Subtotal: 1625.00
VAT (20%): 325.00
Total Payable (GBP): 1950.00`,
    ground_truth: {
      vendor_name: 'Thames Office Outfitters Ltd',
      vendor_address: '22 Bishopsgate, London EC2N 4BQ, United Kingdom',
      invoice_number: 'TOO-UK-5508',
      invoice_date: '2026-10-19',
      due_date: '2026-11-03',
      currency: 'GBP',
      line_items: [
        { description: 'Ergonomic Mesh Task Chair', quantity: 5, unit_price: 240.0, line_total: 1200.0 },
        { description: 'Dual Monitor Gas Arm', quantity: 5, unit_price: 85.0, line_total: 425.0 },
      ],
      subtotal: 1625.0,
      tax_amount: 325.0,
      discount: null,
      grand_total: 1950.0,
      payment_terms: 'Net 15',
      missing_fields: [],
      confidence: 0.98,
    },
  },
  {
    id: 'sample-09',
    title: 'Deccan BuildMart Materials — Grand Total Mismatch',
    category: 'Construction Supplies',
    layout_style: 'wholesale_ledger',
    expected_issue: 'grand_total_mismatch',
    issue_summary: 'Subtotal (42,000) + Tax (7,560) = 49,560, but printed grand total is 50,560.',
    is_test_data: true,
    raw_text: `TEST DATA - MATERIALS INVOICE
DECCAN BUILDMART MATERIALS PVT LTD
Survey 78, Jeedimetla Industrial Park, Hyderabad 500055
Invoice No: DBM/26/1192
Date: 2026-11-01
Due Date: 2026-11-16
Terms: Net 15 Days
Currency: INR

Item                                 Qty     Rate       Total
--------------------------------------------------------------
OPC 53 Grade Cement (50kg Bag)       50     410.00    20500.00
TMT Steel Rebar 12mm (Bundle)        10    2150.00    21500.00
--------------------------------------------------------------
Subtotal:                                             42000.00
GST (18%):                                             7560.00
Grand Total:                                          50560.00`,
    ground_truth: {
      vendor_name: 'Deccan BuildMart Materials Pvt Ltd',
      vendor_address: 'Survey 78, Jeedimetla Industrial Park, Hyderabad 500055',
      invoice_number: 'DBM/26/1192',
      invoice_date: '2026-11-01',
      due_date: '2026-11-16',
      currency: 'INR',
      line_items: [
        { description: 'OPC 53 Grade Cement (50kg Bag)', quantity: 50, unit_price: 410.0, line_total: 20500.0 },
        { description: 'TMT Steel Rebar 12mm (Bundle)', quantity: 10, unit_price: 2150.0, line_total: 21500.0 },
      ],
      subtotal: 42000.0,
      tax_amount: 7560.0,
      discount: null,
      grand_total: 50560.0,
      payment_terms: 'Net 15 Days',
      missing_fields: [],
      confidence: 0.97,
    },
  },
  {
    id: 'sample-10',
    title: 'Spice Route Bistro — Hospitality Folio',
    category: 'Food & Hospitality',
    layout_style: 'thermal_pos',
    expected_issue: 'valid',
    issue_summary: 'Valid restaurant receipt with CGST/SGST combined as tax_amount.',
    is_test_data: true,
    raw_text: `TEST DATA - RESTAURANT BILL
SPICE ROUTE BISTRO
18 Indiranagar 100ft Rd, Bengaluru 560038
Bill #: SRB-40219
Date: 2026-11-09
Currency: INR
-------------------------------
Paneer Tikka Platter    2 x 340.00 =  680.00
Malabar Biryani         3 x 420.00 = 1260.00
Fresh Lime Soda         4 x 110.00 =  440.00
-------------------------------
Subtotal:                            2380.00
GST (5%):                             119.00
Total Amount:                        2499.00`,
    ground_truth: {
      vendor_name: 'Spice Route Bistro',
      vendor_address: '18 Indiranagar 100ft Rd, Bengaluru 560038',
      invoice_number: 'SRB-40219',
      invoice_date: '2026-11-09',
      due_date: null,
      currency: 'INR',
      line_items: [
        { description: 'Paneer Tikka Platter', quantity: 2, unit_price: 340.0, line_total: 680.0 },
        { description: 'Malabar Biryani', quantity: 3, unit_price: 420.0, line_total: 1260.0 },
        { description: 'Fresh Lime Soda', quantity: 4, unit_price: 110.0, line_total: 440.0 },
      ],
      subtotal: 2380.0,
      tax_amount: 119.0,
      discount: null,
      grand_total: 2499.0,
      payment_terms: null,
      missing_fields: ['due_date', 'payment_terms'],
      confidence: 0.95,
    },
  },
  {
    id: 'sample-11',
    title: 'Desert Horizon Trading LLC — Dubai AED Invoice',
    category: 'Electronics Wholesale',
    layout_style: 'corporate_gst',
    expected_issue: 'line_item_mismatch',
    issue_summary: 'Line 1 shows 8 × AED 310.00 = AED 2,580.00 (should be AED 2,480.00).',
    is_test_data: true,
    raw_text: `TEST DATA - TAX INVOICE (UAE)
DESERT HORIZON TRADING LLC
Al Quoz Industrial Area 3, Dubai, UAE
Invoice No: DHT-2026-908
Invoice Date: 2026-10-12
Due Date: 2026-11-11
Terms: Net 30
Currency: AED

Description                         Qty    Unit Price   Line Total
------------------------------------------------------------------
27-inch IPS Commercial Monitor       8       310.00       2580.00
USB-C Docking Hub Pro                4       225.00        900.00
------------------------------------------------------------------
Subtotal:                                                 3480.00
UAE VAT (5%):                                              174.00
Grand Total (AED):                                        3654.00`,
    ground_truth: {
      vendor_name: 'Desert Horizon Trading LLC',
      vendor_address: 'Al Quoz Industrial Area 3, Dubai, UAE',
      invoice_number: 'DHT-2026-908',
      invoice_date: '2026-10-12',
      due_date: '2026-11-11',
      currency: 'AED',
      line_items: [
        { description: '27-inch IPS Commercial Monitor', quantity: 8, unit_price: 310.0, line_total: 2580.0 },
        { description: 'USB-C Docking Hub Pro', quantity: 4, unit_price: 225.0, line_total: 900.0 },
      ],
      subtotal: 3480.0,
      tax_amount: 174.0,
      discount: null,
      grand_total: 3654.0,
      payment_terms: 'Net 30',
      missing_fields: [],
      confidence: 0.96,
    },
  },
  {
    id: 'sample-12',
    title: 'Metro FiberNet — Telecom Utility Bill',
    category: 'Telecom & Utilities',
    layout_style: 'saas_modern',
    expected_issue: 'valid',
    issue_summary: 'Valid telecom invoice with fractional units and clean tax.',
    is_test_data: true,
    raw_text: `TEST DATA - UTILITY STATEMENT
Metro FiberNet Communications Ltd
3rd Floor, Cyber Towers, Madhapur, Hyderabad 500081
Statement No: MFN-202611-602
Bill Date: 2026-11-01
Payment Due: 2026-11-15
Terms: Auto-Debit on Due Date
Currency: INR

Charges:
- Dedicated Leased Line 1 Gbps (1 month @ 18500.00) = 18500.00
- Static IPv4 Block /29 (1 block @ 1500.00) = 1500.00
- Excess Burstable Bandwidth (2.5 TB @ 400.00) = 1000.00

Subtotal: 21000.00
GST (18%): 3780.00
Total Payable: 24780.00`,
    ground_truth: {
      vendor_name: 'Metro FiberNet Communications Ltd',
      vendor_address: '3rd Floor, Cyber Towers, Madhapur, Hyderabad 500081',
      invoice_number: 'MFN-202611-602',
      invoice_date: '2026-11-01',
      due_date: '2026-11-15',
      currency: 'INR',
      line_items: [
        { description: 'Dedicated Leased Line 1 Gbps', quantity: 1, unit_price: 18500.0, line_total: 18500.0 },
        { description: 'Static IPv4 Block /29', quantity: 1, unit_price: 1500.0, line_total: 1500.0 },
        { description: 'Excess Burstable Bandwidth (2.5 TB)', quantity: 2.5, unit_price: 400.0, line_total: 1000.0 },
      ],
      subtotal: 21000.0,
      tax_amount: 3780.0,
      discount: null,
      grand_total: 24780.0,
      payment_terms: 'Auto-Debit on Due Date',
      missing_fields: [],
      confidence: 0.97,
    },
  },
  {
    id: 'sample-13',
    title: 'GreenLeaf Organics Co. — Subtotal Discrepancy',
    category: 'Food Wholesale',
    layout_style: 'wholesale_ledger',
    expected_issue: 'subtotal_mismatch',
    issue_summary: 'Line items sum to USD 1,090.00, but invoice states subtotal USD 1,190.00.',
    is_test_data: true,
    raw_text: `TEST DATA - WHOLESALE ORDER INVOICE
GreenLeaf Organics Co.
710 Willamette St, Eugene, OR 97401
Invoice #: GLO-2026-198
Invoice Date: 2026-10-28
Due Date: 2026-11-27
Payment Terms: Net 30
Currency: USD

Item Description             Qty    Unit Price    Amount
---------------------------------------------------------
Roasted Arabica Beans 5lb     12       45.00      540.00
Matcha Ceremonial Tin          10       55.00      550.00
---------------------------------------------------------
Subtotal:                                        1190.00
Tax (0%):                                           0.00
Grand Total:                                     1190.00`,
    ground_truth: {
      vendor_name: 'GreenLeaf Organics Co.',
      vendor_address: '710 Willamette St, Eugene, OR 97401',
      invoice_number: 'GLO-2026-198',
      invoice_date: '2026-10-28',
      due_date: '2026-11-27',
      currency: 'USD',
      line_items: [
        { description: 'Roasted Arabica Beans 5lb', quantity: 12, unit_price: 45.0, line_total: 540.0 },
        { description: 'Matcha Ceremonial Tin', quantity: 10, unit_price: 55.0, line_total: 550.0 },
      ],
      subtotal: 1190.0,
      tax_amount: 0.0,
      discount: null,
      grand_total: 1190.0,
      payment_terms: 'Net 30',
      missing_fields: [],
      confidence: 0.97,
    },
  },
  {
    id: 'sample-14',
    title: 'QuickCab Fleet Receipt — Missing Subtotal & Tax Breakdown',
    category: 'Corporate Travel',
    layout_style: 'thermal_pos',
    expected_issue: 'missing_fields',
    issue_summary: 'Receipt omits subtotal, tax amount, and vendor address.',
    is_test_data: true,
    raw_text: `TEST DATA - TRAVEL RECEIPT
QuickCab Corporate Mobility
Trip Receipt: QC-884120
Trip Date: 2026-11-10
Currency: INR
-------------------------------
Airport Transfer BLR T2 -> Electronic City
Base & Distance Fare (1 trip x 1450.00) = 1450.00
Toll & Airport Parking (1 x 240.00)     =  240.00
-------------------------------
Total Paid: 1690.00 INR`,
    ground_truth: {
      vendor_name: 'QuickCab Corporate Mobility',
      vendor_address: null,
      invoice_number: 'QC-884120',
      invoice_date: '2026-11-10',
      due_date: null,
      currency: 'INR',
      line_items: [
        { description: 'Base & Distance Fare', quantity: 1, unit_price: 1450.0, line_total: 1450.0 },
        { description: 'Toll & Airport Parking', quantity: 1, unit_price: 240.0, line_total: 240.0 },
      ],
      subtotal: null,
      tax_amount: null,
      discount: null,
      grand_total: 1690.0,
      payment_terms: null,
      missing_fields: ['vendor_address', 'due_date', 'subtotal', 'tax_amount', 'payment_terms'],
      confidence: 0.89,
    },
  },
  {
    id: 'sample-15',
    title: 'Vanguard Legal LLP — Grand Total Rounding/Addition Error',
    category: 'Legal Advisory',
    layout_style: 'freelance_minimal',
    expected_issue: 'grand_total_mismatch',
    issue_summary: 'Subtotal (1,500) + Tax (180) - Discount (150) = 1,530, but grand total says 1,680.',
    is_test_data: true,
    raw_text: `TEST DATA - LEGAL FEE INVOICE
Vanguard Legal LLP
88 Connaught Place, New Delhi 110001
Invoice Ref: VGL-2026-773
Date: 2026-11-12
Due Date: 2026-12-12
Terms: Net 30 Days
Currency: USD

Professional Services:
1. IP Trademark Filing Review (3 hrs @ 350.00) = 1050.00
2. Vendor Master Agreement Draft (1 doc @ 450.00) = 450.00

Subtotal: 1500.00
Retainer Discount: 150.00
Service Tax: 180.00
Grand Total Due: 1680.00`,
    ground_truth: {
      vendor_name: 'Vanguard Legal LLP',
      vendor_address: '88 Connaught Place, New Delhi 110001',
      invoice_number: 'VGL-2026-773',
      invoice_date: '2026-11-12',
      due_date: '2026-12-12',
      currency: 'USD',
      line_items: [
        { description: 'IP Trademark Filing Review', quantity: 3, unit_price: 350.0, line_total: 1050.0 },
        { description: 'Vendor Master Agreement Draft', quantity: 1, unit_price: 450.0, line_total: 450.0 },
      ],
      subtotal: 1500.0,
      tax_amount: 180.0,
      discount: 150.0,
      grand_total: 1680.0,
      payment_terms: 'Net 30 Days',
      missing_fields: [],
      confidence: 0.96,
    },
  },
];
