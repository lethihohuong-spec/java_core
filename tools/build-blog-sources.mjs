// Sinh js/data/phase12/blog-api-sources.js từ các tag step-01..step-11 của projects/blog-api.
//
// Vì sao: mã trong các trang bài học phải là BẢN SAO CHÍNH XÁC của mã đã chạy được (đã qua test), không chép tay.
// Với mỗi tag, script lưu:
//   window.BLOG_SRC[tag][path]  = NỘI DUNG của các tệp được thêm/sửa ở bước đó (so với tag trước);
//   window.BLOG_META[tag]       = { subject, totalTests, files: [{path, status, lines, diff?}], generated: [{path, status}] }
//                                 (diff chỉ có cho tệp được SỬA: đúng những dòng cần thêm/bớt so với bước trước).
//
// Chạy:  node tools/build-blog-sources.mjs
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const repo = join(root, 'projects', 'blog-api');
const out = join(root, 'js', 'data', 'phase12', 'blog-api-sources.js');

const git = (...args) => execFileSync('git', ['-C', repo, ...args], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });

// Tệp không đưa nội dung vào bài (sinh tự động, nhị phân, hoặc quá dài/không có giá trị giảng dạy).
// Chúng vẫn được liệt kê ở meta.generated để bài hướng dẫn cách sinh ra.
const EXCLUDE = [
  /^mvnw(\.cmd)?$/, /^\.mvn\//, /^\.gitattributes$/, /^LICENSE$/,
  /^docs\/openapi\.yaml$/,                       // 1.100+ dòng sinh tự động: bài chỉ trích đoạn
  /^src\/test\/resources\/migration-checksums\.properties$/,
];
const excluded = (p) => EXCLUDE.some((re) => re.test(p));

// Tổng số test sau các bước 1-3 (đã chạy lúc xây; từ bước 4 trở đi lấy từ tiêu đề commit "(N test xanh)").
const TESTS_FROM_RUNS = { 'step-01': 1, 'step-02': 17, 'step-03': 34 };

const lines = (text) => text.split('\n');

const tags = git('tag', '--list', 'step-*').trim().split('\n').sort();
const result = {};
const meta = {};
const stats = [];
let previous = null;

for (const tag of tags) {
  const changes = previous
    ? lines(git('diff', '--name-status', '--no-renames', previous, tag).trim()).filter(Boolean)
        .map((l) => l.split('\t')).filter(([status]) => status !== 'D').map(([status, path]) => ({ status, path }))
    : lines(git('ls-tree', '-r', '--name-only', tag).trim()).filter(Boolean).map((path) => ({ status: 'A', path }));

  const files = {};
  const listed = [];
  const generated = [];
  for (const { status, path } of changes) {
    if (excluded(path)) {
      generated.push({ path, status });
      continue;
    }
    const content = git('show', `${tag}:${path}`).replace(/\r\n/g, '\n');
    files[path] = content;
    const entry = { path, status, lines: lines(content.replace(/\n$/, '')).length };
    if (status === 'M') {
      // Diff so với bước trước: người học thấy CHÍNH XÁC phải sửa gì trong tệp đã có.
      const raw = git('diff', '-U3', '--no-color', '--no-renames', previous, tag, '--', path).replace(/\r\n/g, '\n');
      entry.diff = lines(raw).filter((l) => !/^(diff --git|index |--- |\+\+\+ )/.test(l)).join('\n').trim();
    }
    listed.push(entry);
  }
  result[tag] = files;

  const subject = git('log', '-1', '--format=%s', tag).trim();
  const m = subject.match(/\((\d+) test xanh\)/);
  const totalTests = m ? Number(m[1]) : TESTS_FROM_RUNS[tag];
  meta[tag] = { subject, totalTests, files: listed, generated };

  const bytes = Object.values(files).reduce((sum, c) => sum + Buffer.byteLength(c), 0);
  const modified = listed.filter((f) => f.status === 'M').length;
  stats.push(`${tag}: ${listed.length} tệp (${modified} sửa), ${generated.length} sinh bằng lệnh, ${totalTests} test, ${(bytes / 1024).toFixed(1)} KB`);
  previous = tag;
}

const header = '// TỆP SINH TỰ ĐỘNG bởi tools/build-blog-sources.mjs từ các tag Git của projects/blog-api. KHÔNG sửa tay.\n';
writeFileSync(out, `${header}window.BLOG_SRC = ${JSON.stringify(result)};\nwindow.BLOG_META = ${JSON.stringify(meta)};\n`, 'utf8');
console.log(stats.join('\n'));
console.log(`\nĐã ghi ${out} (${((Buffer.byteLength(JSON.stringify(result)) + Buffer.byteLength(JSON.stringify(meta))) / 1024).toFixed(0)} KB)`);
