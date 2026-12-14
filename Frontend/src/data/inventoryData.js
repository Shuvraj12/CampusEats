// Sample data until the MySQL API is added
const initialInventory = [
            // 1. Fresh Vegetables (7 items)
            { id: 'v1', section: 'vegetables', sku: 'SLD-VEG-01', name: 'Ladyfinger (Bhindi)', qty: 10.00, threshold: 5.00, unit: 'kg', expiry: '2026-12-18' },
            { id: 'v2', section: 'vegetables', sku: 'SLD-VEG-02', name: 'Potato (Aloo)', qty: 35.00, threshold: 12.00, unit: 'kg', expiry: '2027-01-12' },
            { id: 'v3', section: 'vegetables', sku: 'SLD-VEG-03', name: 'Tomato (Tamatar)', qty: 0.00, threshold: 8.00, unit: 'kg', expiry: null },
            { id: 'v4', section: 'vegetables', sku: 'SLD-VEG-04', name: 'Onion (Pyaz)', qty: 28.00, threshold: 10.00, unit: 'kg', expiry: '2027-01-20' },
            { id: 'v5', section: 'vegetables', sku: 'SLD-VEG-05', name: 'Cauliflower (Phool Gobhi)', qty: 4.00, threshold: 6.00, unit: 'kg', expiry: '2026-12-16' },
            { id: 'v6', section: 'vegetables', sku: 'SLD-VEG-06', name: 'Spinach (Palak)', qty: 6.50, threshold: 4.00, unit: 'kg', expiry: '2026-12-15' },
            { id: 'v7', section: 'vegetables', sku: 'SLD-VEG-07', name: 'Green Chili (Hari Mirch)', qty: 1.20, threshold: 2.00, unit: 'kg', expiry: '2026-12-19' },

            // 2. Indian Masalas & Spices (10 items)
            { id: 'm1', section: 'masalas', sku: 'SLD-MSL-01', name: 'Jeera (Cumin Seeds)', qty: 2.50, threshold: 1.00, unit: 'kg', expiry: '2027-11-30' },
            { id: 'm2', section: 'masalas', sku: 'SLD-MSL-02', name: 'Lal Mirch Powder (Red Chili)', qty: 3.00, threshold: 1.50, unit: 'kg', expiry: '2027-10-15' },
            { id: 'm3', section: 'masalas', sku: 'SLD-MSL-03', name: 'Haldi Powder (Turmeric)', qty: 0.80, threshold: 1.50, unit: 'kg', expiry: '2027-09-15' },
            { id: 'm4', section: 'masalas', sku: 'SLD-MSL-04', name: 'Dhania Powder (Coriander)', qty: 4.00, threshold: 1.50, unit: 'kg', expiry: '2027-10-01' },
            { id: 'm5', section: 'masalas', sku: 'SLD-MSL-05', name: 'Garam Masala', qty: 0.00, threshold: 1.00, unit: 'kg', expiry: null },
            { id: 'm6', section: 'masalas', sku: 'SLD-MSL-06', name: 'Rai / Sarson (Mustard Seeds)', qty: 2.00, threshold: 1.00, unit: 'kg', expiry: '2027-11-20' },
            { id: 'm7', section: 'masalas', sku: 'SLD-MSL-07', name: 'Hing (Asafoetida)', qty: 0.25, threshold: 0.30, unit: 'kg', expiry: '2027-08-10' },
            { id: 'm8', section: 'masalas', sku: 'SLD-MSL-08', name: 'Kashmiri Lal Mirch', qty: 2.20, threshold: 1.00, unit: 'kg', expiry: '2027-10-25' },
            { id: 'm9', section: 'masalas', sku: 'SLD-MSL-09', name: 'Amchur Powder', qty: 1.50, threshold: 0.75, unit: 'kg', expiry: '2027-07-30' },
            { id: 'm10', section: 'masalas', sku: 'SLD-MSL-10', name: 'Kasuri Methi', qty: 0.00, threshold: 0.50, unit: 'kg', expiry: null },

            // 3. Biscuits & Packaged Tea Snacks (6 items)
            { id: 'b1', section: 'biscuits', sku: 'SLD-BSC-01', name: 'Parle-G Glucose Biscuits', qty: 45, threshold: 20, unit: 'packs', expiry: '2027-05-15' },
            { id: 'b2', section: 'biscuits', sku: 'SLD-BSC-02', name: 'Britannia Good Day Cashew', qty: 12, threshold: 15, unit: 'packs', expiry: '2027-04-22' },
            { id: 'b3', section: 'biscuits', sku: 'SLD-BSC-03', name: 'Britannia Marie Gold', qty: 30, threshold: 15, unit: 'packs', expiry: '2027-06-10' },
            { id: 'b4', section: 'biscuits', sku: 'SLD-BSC-04', name: 'Sunfeast Dark Fantasy', qty: 0, threshold: 10, unit: 'packs', expiry: null },
            { id: 'b5', section: 'biscuits', sku: 'SLD-BSC-05', name: 'Monaco Salted Biscuits', qty: 22, threshold: 12, unit: 'packs', expiry: '2027-05-01' },
            { id: 'b6', section: 'biscuits', sku: 'SLD-BSC-06', name: 'Rusk / Toast Tea Packs', qty: 8, threshold: 12, unit: 'packs', expiry: '2027-02-18' },

            // 4. Liquid Food Inventory (5 items)
            { id: 'l1', section: 'liquid', sku: 'LIQ-DRY-01', name: 'Amul Taaza Toned Milk', storage: 'Chilled', qty: 25.00, threshold: 12.00, unit: 'L', expiry: '2026-12-16' },
            { id: 'l2', section: 'liquid', sku: 'LIQ-OIL-01', name: 'Mustard Oil (Kachi Ghani)', storage: 'Ambient', qty: 8.00, threshold: 5.00, unit: 'L', expiry: '2027-10-12' },
            { id: 'l3', section: 'liquid', sku: 'LIQ-OIL-02', name: 'Pure Cow Ghee', storage: 'Ambient', qty: 3.50, threshold: 4.00, unit: 'L', expiry: '2027-09-20' },
            { id: 'l4', section: 'liquid', sku: 'LIQ-DRY-02', name: 'Fresh Curd / Chaas', storage: 'Chilled', qty: 0.00, threshold: 8.00, unit: 'L', expiry: null },
            { id: 'l5', section: 'liquid', sku: 'LIQ-CHU-01', name: 'Tamarind & Mint Chutney Base', storage: 'Chilled', qty: 6.00, threshold: 3.00, unit: 'L', expiry: '2026-12-20' },

            // 5. Dairy Solids & Grains/Pulses (4 items)
            { id: 'd1', section: 'dairy_grains', sku: 'SLD-DRY-01', name: 'Paneer (Fresh Malai)', qty: 4.00, threshold: 5.00, unit: 'kg', expiry: '2026-12-16' },
            { id: 'd2', section: 'dairy_grains', sku: 'SLD-GRN-01', name: 'Basmati Rice', qty: 50.00, threshold: 15.00, unit: 'kg', expiry: '2027-08-15' },
            { id: 'd3', section: 'dairy_grains', sku: 'SLD-GRN-02', name: 'Toor Dal', qty: 22.00, threshold: 10.00, unit: 'kg', expiry: '2027-08-01' },
            { id: 'd4', section: 'dairy_grains', sku: 'SLD-GRN-03', name: 'Besan (Gram Flour)', qty: 15.00, threshold: 6.00, unit: 'kg', expiry: '2027-06-30' }
        ]

export default initialInventory
