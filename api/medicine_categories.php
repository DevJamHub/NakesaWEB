<?php
// Kategori obat → MedicineController.
//   GET → [{id, name, practice_id, sort_order}, …]  (practice_id null = kategori bawaan untuk semua praktik)
require __DIR__ . '/../app/api.php';

if (method() !== 'GET') {
    methodNotAllowed();
}
respond((new MedicineController(account()))->categories());
