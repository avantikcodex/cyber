// Synthetic fictional test corpus demonstrating all 6 supported PII categories,
// repeated entities across casing/formatting variations, invalid Luhn/IPv4 negatives,
// overlapping numeric boundaries, and normal business prose.

export const SAMPLE_TEXT_DOCUMENT = `PRIVACY//ZERO — SYNTHETIC CUSTOMER ESCALATION MEMO (FICTIONAL DATA)
Ticket Ref: ESC-2026-4418 | Date: 2026-11-27 | Priority: High

1. Primary Customer Contact
Name: Aarav Mehta (Account Tier: Enterprise)
Primary Email: aarav.mehta@example.in
Billing CC Email: Aarav.Mehta@example.in
Backup Escalation Email: priya.nair@sampleorg.net
Mobile Number: +91 98765 43210
Callback Number (same customer): 9876543210
Secondary Contact: +91-91234-56789

2. Identity & Payment Verification Records (Synthetic)
PAN Card on file: ABCDE1234F
Alternate Signatory PAN: PQRSX9876K
Aadhaar Candidate (Verhoeff-valid test): 2345 6789 0124
Aadhaar Candidate (Format-valid test): 9876-5432-1098
Primary Settlement Card (Luhn-valid): 4532-0151-1283-0366
Repeat Settlement Card Reference: 4532 0151 1283 0366
Corporate Visa Test Card (Luhn-valid): 4916-3385-0608-2190

3. Network & Telemetry Logs
Authorized Gateway IP: 192.168.10.24
Secondary Edge Node: 10.0.42.108
Repeated Gateway Log: 192.168.10.24

4. Non-PII & Boundary Control Cases (Must NOT be redacted)
Invalid Luhn Candidate A: 4532-0151-1283-0367
Invalid Luhn Candidate B: 5425233430109904
Invalid IPv4 Octet Overflow: 256.100.50.25
Incomplete IPv4 Candidate: 192.168.1
Invalid PAN (lowercase/wrong shape): abcde1234f / ABCD12345E
Invoice Amount: INR 48,250.00 | Order Ref: ORD-90812

5. Follow-up Summary
Please notify aarav.mehta@example.in and priya.nair@sampleorg.net once card 4532-0151-1283-0366
and PAN ABCDE1234F are cleared on gateway 10.0.42.108, or call +91 98765 43210.`;

export const SAMPLE_CSV_DOCUMENT = `ticket_id,customer_email,phone,pan_id,aadhaar_ref,card_number,client_ip,notes
TKT-101,aarav.mehta@example.in,+91 98765 43210,ABCDE1234F,2345 6789 0124,4532-0151-1283-0366,192.168.10.24,"Escalated by aarav.mehta@example.in; gateway 192.168.10.24 verified."
TKT-102,priya.nair@sampleorg.net,+91-91234-56789,PQRSX9876K,9876-5432-1098,4916-3385-0608-2190,10.0.42.108,"Line 1: callback 9876543210
Line 2: invalid Luhn ref 4532-0151-1283-0367 kept intact"
TKT-103,Aarav.Mehta@example.in,9876543210,ABCDE1234F,2345 6789 0124,4532 0151 1283 0366,256.100.50.25,"Repeat identity check; invalid IP 256.100.50.25 should remain unredacted."`;
