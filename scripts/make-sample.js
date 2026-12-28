// Writes sample/qaser-tech-sample.xlsx: demo laptops with made-up prices, also used as the Excel template.
const fs = require('fs'), path = require('path');
const { writeWorkbook } = require('../lib/excel');
const cols = ['sku', 'brand', 'model', 'category', 'condition', 'cpu', 'ram', 'storage', 'gpu', 'screen', 'os', 'color', 'weight', 'warranty', 'price', 'oldPrice', 'stock'];
const rows = [
  ['QT-101', 'HP', 'Victus 15', 'ألعاب', 'جديد', 'Intel Core i5-13420H', '16GB', '512GB SSD', 'NVIDIA RTX 4050 6GB', '15.6" FHD 144Hz', 'Windows 11', 'أزرق', '2.29 kg', 'سنة', 849, 929, 6],
  ['QT-102', 'HP', 'EliteBook 840 G8', 'أعمال', 'مستعمل', 'Intel Core i5-1145G7', '16GB', '512GB SSD', 'Intel Iris Xe', '14" FHD', 'Windows 11 Pro', 'فضي', '1.32 kg', '3 أشهر', 389, '', 12],
  ['QT-103', 'HP', 'Pavilion 14', 'دراسة', 'جديد', 'Intel Core Ultra 5 125U', '16GB', '512GB SSD', 'Intel Graphics', '14" FHD+', 'Windows 11', 'فضي', '1.4 kg', 'سنة', 699, '', 4],
  ['QT-201', 'Dell', 'XPS 13 9340', 'أعمال', 'جديد', 'Intel Core Ultra 7 155H', '16GB', '1TB SSD', 'Intel Arc', '13.4" FHD+', 'Windows 11 Pro', 'فضي', '1.19 kg', 'سنة', 1349, 1449, 3],
  ['QT-202', 'Dell', 'Latitude 5420', 'أعمال', 'مستعمل', 'Intel Core i7-1185G7', '16GB', '256GB SSD', 'Intel Iris Xe', '14" FHD', 'Windows 11 Pro', 'رمادي', '1.4 kg', '3 أشهر', 359, '', 9],
  ['QT-203', 'Dell', 'Inspiron 15 3530', 'دراسة', 'جديد', 'Intel Core i5-1335U', '8GB', '512GB SSD', 'Intel Iris Xe', '15.6" FHD 120Hz', 'Windows 11', 'أسود', '1.65 kg', 'سنة', 549, '', 7],
  ['QT-301', 'Lenovo', 'Legion 5 16IRX9', 'ألعاب', 'جديد', 'Intel Core i7-14650HX', '32GB', '1TB SSD', 'NVIDIA RTX 4070 8GB', '16" WQXGA 165Hz', 'Windows 11', 'رمادي', '2.3 kg', 'سنة', 1599, 1699, 2],
  ['QT-302', 'Lenovo', 'ThinkPad X1 Carbon Gen 11', 'أعمال', 'جديد', 'Intel Core i7-1355U', '16GB', '1TB SSD', 'Intel Iris Xe', '14" WUXGA', 'Windows 11 Pro', 'أسود', '1.12 kg', '3 سنوات', 1490, '', 3],
  ['QT-303', 'Lenovo', 'IdeaPad Slim 3', 'دراسة', 'جديد', 'AMD Ryzen 5 7520U', '8GB', '512GB SSD', 'AMD Radeon 610M', '15.6" FHD', 'Windows 11', 'أزرق', '1.62 kg', 'سنة', 429, 479, 15],
  ['QT-401', 'Asus', 'ROG Strix G16', 'ألعاب', 'جديد', 'Intel Core i9-14900HX', '32GB', '1TB SSD', 'NVIDIA RTX 4080 12GB', '16" QHD+ 240Hz', 'Windows 11', 'أسود', '2.5 kg', 'سنتان', 2390, '', 1],
  ['QT-402', 'Asus', 'TUF Gaming A15', 'ألعاب', 'جديد', 'AMD Ryzen 7 7735HS', '16GB', '512GB SSD', 'NVIDIA RTX 4060 8GB', '15.6" FHD 144Hz', 'Windows 11', 'رمادي', '2.2 kg', 'سنتان', 1049, '', 5],
  ['QT-403', 'Asus', 'Zenbook 14 OLED', 'أعمال', 'جديد', 'Intel Core Ultra 7 155H', '16GB', '1TB SSD', 'Intel Arc', '14" 2.8K OLED', 'Windows 11', 'أزرق', '1.2 kg', 'سنتان', 1099, 1199, 0],
  ['QT-501', 'Apple', 'MacBook Air 13 M3', 'دراسة', 'جديد', 'Apple M3', '16GB', '256GB SSD', 'Apple 8-core GPU', '13.6" Liquid Retina', 'macOS', 'فضي', '1.24 kg', 'سنة', 1049, '', 8],
  ['QT-502', 'Apple', 'MacBook Pro 14 M3 Pro', 'تصميم', 'جديد', 'Apple M3 Pro', '18GB', '512GB SSD', 'Apple 14-core GPU', '14.2" Liquid Retina XDR', 'macOS', 'أسود', '1.61 kg', 'سنة', 1899, '', 2],
  ['QT-601', 'Acer', 'Nitro V 15', 'ألعاب', 'جديد', 'Intel Core i5-13420H', '8GB', '512GB SSD', 'NVIDIA RTX 3050 6GB', '15.6" FHD 144Hz', 'Windows 11', 'أسود', '2.1 kg', 'سنة', 719, 779, 6],
  ['QT-701', 'MSI', 'Creator Z17', 'تصميم', 'جديد', 'Intel Core i9-13950HX', '64GB', '2TB SSD', 'NVIDIA RTX 4070 8GB', '17" QHD+ 165Hz', 'Windows 11 Pro', 'رمادي', '2.49 kg', 'سنة', 2799, '', 1],
];
const products = rows.map((r) => Object.fromEntries(cols.map((c, i) => [c, r[i]])));
writeWorkbook(products).then((b) => fs.writeFileSync(path.join(__dirname, '..', 'sample', 'qaser-tech-sample.xlsx'), b));
