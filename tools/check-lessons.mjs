// Kiểm tra các tệp bài học của dự án 1 mà KHÔNG cần trình duyệt: nạp chúng như trình duyệt sẽ nạp
// (helpers.js, blog-api-sources.js, blog-api-helpers.js, rồi các tệp bài), và báo lỗi nếu:
//  - một đoạn trích (from/to) không tìm thấy trong mã nguồn của tag;
//  - một tệp được tham chiếu không tồn tại ở tag đó;
//  - cấu trúc bài sai (thiếu blocks, quiz sai đáp án...).
//
// Chạy:  node tools/check-lessons.mjs [tệp-bài-1.js tệp-bài-2.js ...]
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const data = (p) => join(root, 'js', 'data', p);

const sandbox = { console };
sandbox.window = sandbox;
vm.createContext(sandbox);

const load = (path) => vm.runInContext(readFileSync(path, 'utf8'), sandbox, { filename: path });

load(data('helpers.js'));
load(data('phase12/blog-api-sources.js'));
load(data('phase12/blog-api-helpers.js'));

const lessonFiles = process.argv.slice(2).length
  ? process.argv.slice(2)
  : ['blog-api-00-overview.js', 'blog-api-01-03.js', 'blog-api-04.js', 'blog-api-05-06.js', 'blog-api-07-08.js', 'blog-api-09-11.js'];

let problems = 0;
for (const f of lessonFiles) {
  const path = f.includes('/') || f.includes('\\') ? f : data('phase12/' + f);
  try {
    load(path);
    console.log('OK  nạp được', f);
  } catch (e) {
    problems++;
    console.log('LỖI', f, '->', e.message);
  }
}

// Kiểm tra cấu trúc của các bài đã nạp
for (const [id, lesson] of Object.entries(sandbox.LESSONS)) {
  if (!String(id).startsWith('78')) continue;
  const where = `bài ${id}`;
  const fail = (msg) => { problems++; console.log('LỖI', where, msg); };
  if (!Array.isArray(lesson.blocks) || lesson.blocks.length === 0) fail('thiếu blocks');
  if (!Array.isArray(lesson.goals) || lesson.goals.length === 0) fail('thiếu goals');
  if (!Array.isArray(lesson.summary) || lesson.summary.length === 0) fail('thiếu summary');
  for (const q of lesson.quiz || []) {
    if (!Array.isArray(q.options) || q.options.length < 2) fail('quiz thiếu lựa chọn: ' + q.q);
    else if (!(q.answer >= 0 && q.answer < q.options.length)) fail('quiz đáp án ngoài phạm vi: ' + q.q);
  }
  const json = JSON.stringify(lesson.blocks);
  if (json.includes('§{')) fail('còn ký tự §{ chưa được đổi thành ${');
  console.log(`bài ${String(id).padEnd(6)} ${String(lesson.blocks.length).padStart(3)} khối, ${String((lesson.exercises || []).length)} bài tập, ${String((lesson.quiz || []).length)} câu hỏi, ${(json.length / 1024).toFixed(0)} KB`);
}

if (problems) {
  console.log(`\n${problems} vấn đề.`);
  process.exit(1);
}
console.log('\nTất cả bài hợp lệ.');
