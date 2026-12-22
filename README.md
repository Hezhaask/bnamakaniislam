# بنەماکانی ئیسلام – وێب ئەپ 

هەموو ٢٩ وانەکە، ٨٩ پرسیار، تاقیکردنەوەی گشتی و بڕوانامە، خشتەی ئەستێرەی هەفتانە، ئەزبەرکردن، و بەشی دایک و باوک. بەبێ ئینتەرنێتیش کار دەکات.

## کردنەوە لەسەر کۆمپیوتەر
کرتەکردن لە `index.html` بەس نییە؛ پێویستی بە سێرڤەرێکی بچووکە. لەناو فۆڵدەرەکەدا:

    python3 -m http.server 8000

پاشان `http://localhost:8000` بکەرەوە.

## گۆڕینی ناوەڕۆک
- `content/book.json`: بەش و لیستی وانەکان
- `content/lessons/lesson-XX.json`: ناوەڕۆک و ڕاهێنانی هەر وانەیەک
- `content/ui.json`: دەقی دوگمە و پەیامەکان
- `content/exam.json`: تاقیکردنەوە و بڕوانامە، `content/stars.json`: خشتەی ئەستێرە، `content/memorize.json`: ئەزبەرکردن
- `content/parents.json`: ڕێنمایی دایک و باوک. بۆ پیشاندانی پاشکۆی «گەورە دەبم» دوای پێداچوونەوەی زانستی، `"showGrowingUp": false` بکە بە `true`.
- گۆڕینی وێنە یان فۆنت: وێنەکە بە هەمان ناو دابنێ و `VERSION` لە `sw.js` بگۆڕە. فایلی نوێ پێویستە بخرێتە `precache.json` یشەوە.

## پشکنینی دەق لەگەڵ DOCX
    pip install python-docx pillow
    python3 tools/verify.py کتێب.docx

ئاگاداری: `tools/build_content.py` فایلەکانی `book.json` و وانەکان لە DOCX ـەوە دووبارە دروست دەکاتەوە و دەستکارییەکانت دەسڕێتەوە.

## فۆنت
Noto Naskh Arabic و Amiri بە مۆڵەتی SIL OFL لە فۆڵدەری `fonts` دان.
