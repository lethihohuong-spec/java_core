(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;
  const { file, where } = window.BLOG;

  Object.assign(window.LESSONS, {

    /* ═════════════════════════ BƯỚC 5 ═════════════════════════ */
    '78-5': {
      time: '240 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Viết CRUD bài viết mà tác giả LUÔN là người gọi, chống mass assignment',
        'Tập trung mọi quy tắc "ai được làm gì" ở một chỗ, test được bằng Java thuần (chống BOLA/IDOR)',
        'Chọn có chủ đích giữa 404 và 403, và ghi lại thành quy ước',
        'Chống mất cập nhật bằng ETag / If-Match + khoá lạc quan; chứng minh bằng test đua nhau',
        'Hiểu vì sao đồng hồ phải cắt về micro giây khi lưu vào PostgreSQL',
      ],
      blocks: [
        where('step-05', 'Sau bước này: 100 test xanh.'),
        ...window.BLOG.handsOn('step-05'),

        h('1. Hai lỗ hổng phổ biến nhất của API CRUD'),
        table(['Lỗ hổng', 'Ví dụ', 'Phòng thủ trong bước này'], [
          ['<strong>BOLA/IDOR</strong> (truy cập đối tượng không kiểm quyền)', '<code>PUT /api/posts/123</code> sửa được bài của người khác chỉ vì biết id', '<code>PostAccess</code>: mọi thao tác kiểm quyền <em>trên đúng đối tượng</em> ở server'],
          ['<strong>Mass assignment</strong>', 'Client gửi thêm <code>"authorId": "..."</code>, <code>"status":"PUBLISHED"</code>, <code>"version":99</code> và server nhận hết', 'DTO <em>không có</em> những trường đó; tác giả lấy từ token'],
          ['<strong>Mất cập nhật</strong> (lost update)', 'Hai tab cùng sửa, bản lưu sau ghi đè bản trước mà không ai hay', '<code>ETag</code>/<code>If-Match</code> + <code>@Version</code>'],
        ]),

        h('2. Quy ước 404 so với 403 (ADR-0003)'),
        table(['Tình huống', 'Phản hồi', 'Lý do'], [
          ['Xem <strong>bản nháp của người khác</strong>', '<strong>404</strong>', 'Người gọi không được phép biết bài đó tồn tại'],
          ['Sửa/xoá/công khai <strong>bản nháp của người khác</strong>', '<strong>404</strong>', 'Như trên'],
          ['Sửa/xoá <strong>bài đã đăng của người khác</strong>', '<strong>403</strong>', 'Ai cũng thấy bài này, không có gì để giấu; 403 giúp client hiểu'],
          ['Quản trị viên sửa bài của người khác', '<strong>403</strong>', 'Quản trị viên <em>xem</em> được mọi bài nhưng không sửa được nội dung của người khác'],
          ['Khách gọi endpoint cần xác thực', '<strong>401</strong>', '—'],
        ]),
        h3('Toàn bộ quy tắc nằm ở MỘT lớp Java thuần'),
        file('step-05', 'src/main/java/com/acme/blog/post/PostAccess.java', { from: 'final class PostAccess', to: 'static ApiException postNotFound' }),
        p('Lớp này không phụ thuộc Spring hay CSDL nên test được trong vài mili-giây, và quan trọng hơn: <strong>không có quy tắc quyền nào rải rác trong controller</strong>. Muốn biết "ai sửa được bài" chỉ cần đọc một nơi.'),
        file('step-05', 'src/test/java/com/acme/blog/post/PostAccessTest.java', { from: 'void anotherUsersDraftLooksLikeItDoesNotExist', to: 'void theOwnerPassesTheOwnershipCheck' }),

        h('3. DTO không có trường nguy hiểm'),
        file('step-05', 'src/main/java/com/acme/blog/post/CreatePostRequest.java', { from: 'public record CreatePostRequest' }),
        p('<code>CreatePostRequest</code> chỉ có <code>title</code>, <code>body</code>, <code>tags</code>. Không có <code>authorId</code>, <code>status</code>, <code>version</code>, <code>slug</code>. Nếu client gửi thêm, Jackson bỏ qua chúng. Test chứng minh:'),
        file('step-05', 'src/test/java/com/acme/blog/post/PostWriteTest.java', { from: 'void clientCannotSetAuthorStatusVersionOrSlugByAddingExtraFields', to: 'void createValidatesTitleBodyAndTags' }),

        h('4. Dịch vụ: nơi các quy tắc gặp nhau'),
        file('step-05', 'src/main/java/com/acme/blog/post/PostService.java', { from: 'public PostResponse create', to: 'public PostResponse get' }),
        file('step-05', 'src/main/java/com/acme/blog/post/PostService.java', { from: 'public PostResponse update', to: 'public PostResponse publish' }),
        ul([
          '<strong>Tác giả lấy từ <code>me</code></strong> (đối tượng được dựng từ token đã xác thực), không bao giờ từ request.',
          '<strong>Hai lớp bảo vệ khi sửa</strong>: (1) so <code>If-Match</code> với phiên bản hiện tại (bắt trường hợp "bản đã cũ từ trước"); (2) <code>@Version</code> của Hibernate (bắt trường hợp hai request <em>đến cùng lúc</em>: cả hai qua bước 1, nhưng chỉ một bên ghi được).',
          '<code>saveAndFlush</code> thay vì <code>save</code>: để lỗi xung đột (nếu có) xảy ra ngay tại đây thay vì lúc commit, và để <code>version</code> trong phản hồi đã được cập nhật.',
          '<strong>Slug không đổi khi sửa tiêu đề</strong>: đường dẫn đã chia sẻ không được hỏng. Slug trùng thì thêm hậu tố ngẫu nhiên; chỉ mục unique là chốt chặn cuối.',
        ]),
        file('step-05', 'src/main/java/com/acme/blog/post/Slugs.java', { from: 'static String slugify', to: '        if (s.length() > MAX_LENGTH)' }),
        note('"đ" <strong>không</strong> phân rã thành "d" + dấu trong Unicode, nên <code>Normalizer.NFD</code> một mình sẽ để lại "đ". Phải thay <code>đ→d</code> thủ công trước. Đây là lỗi tiếng Việt kinh điển; <code>SlugsTest</code> có ca "Đường đến Java 25…".'),

        h('5. ETag và If-Match'),
        file('step-05', 'src/main/java/com/acme/blog/post/PostController.java', { from: '@PutMapping("/{id}")', to: '@PostMapping("/{id}/publish")' }),
        file('step-05', 'src/main/java/com/acme/blog/web/IfMatch.java', { from: 'public static long requireVersion' }),
        table(['Tình huống', 'Phản hồi'], [
          ['Không gửi <code>If-Match</code>', '<strong>428</strong> Precondition Required (<code>if-match-required</code>)'],
          ['<code>If-Match</code> không phải số', '<strong>400</strong> (<code>invalid-if-match</code>)'],
          ['Phiên bản đã cũ', '<strong>412</strong> Precondition Failed (<code>version-mismatch</code>)'],
          ['Hai người đua nhau, cùng dựa trên phiên bản 0', 'Một người <strong>200</strong>, người còn lại <strong>412</strong> hoặc <strong>409</strong> (từ khoá lạc quan)'],
        ]),
        p('Test khó nhất của bước này: 6 luồng ảo cùng gửi <code>PUT</code> với cùng ETag. <strong>Đúng một</strong> luồng thắng, những luồng còn lại bị từ chối, và phiên bản trong CSDL tăng đúng một lần:'),
        file('step-05', 'src/test/java/com/acme/blog/post/PostWriteTest.java', { from: 'void twoPeopleEditingAtTheSameTimeCannotBothWin', to: '    // ───────────────────────── xoá bài' }),
        note('Lưu ý: <strong>công khai và gỡ công khai cũng tăng <code>version</code></strong> (chúng sửa bài). Vì vậy một bài vừa tạo có ETag <code>"0"</code>, sau khi công khai có ETag <code>"1"</code>. Bước 9 sẽ vấp phải điều này.'),

        h('6. Đồng hồ và độ chính xác thời gian'),
        p('Test <code>publishSetsPublishedAtAndIsIdempotent</code> đỏ với thông báo kỳ lạ: lần gọi đầu trả <code>2026-12-08T06:12:36.801875500Z</code>, lần đọc sau trả <code>…801876Z</code>. Cùng một bài, hai giá trị. Nguyên nhân: <code>Instant</code> trong bộ nhớ có độ chính xác nano giây (Windows cho 100 ns), còn <strong><code>timestamptz</code> của PostgreSQL chỉ lưu đến micro giây</strong>. Giá trị trả về ngay sau khi ghi (còn trong bộ nhớ) khác giá trị đọc lại từ CSDL.'),
        file('step-05', 'src/main/java/com/acme/blog/config/ClockConfig.java'),
        warn('<strong>Đây đúng là loại lỗi mà H2 sẽ che giấu</strong> (H2 có độ chính xác thời gian khác PostgreSQL). Nó chỉ lộ vì test chạy trên PostgreSQL thật, lý do chính của bước 1. Sửa tận gốc ở nguồn (đồng hồ chạy theo micro giây) hay hơn rải <code>truncatedTo(MICROS)</code> khắp nơi.'),

        h('7. Chuyện đã xảy ra khi tôi làm bước này'),
        table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
          ['2 test slug đỏ: mong đợi <code>hoc-spring-boot-4…</code> nhưng nhận <code>…-036222</code>', 'CSDL dùng chung giữa các test; các test trước đã tạo bài cùng tiêu đề nên slug "đã bị dùng"', 'Thêm <code>Db.reset(jdbc)</code> (TRUNCATE tất cả) vào <code>@BeforeEach</code> của lớp test này'],
          ['<code>publishedAt</code> lần đầu khác lần đọc sau (nano so với micro giây)', 'PostgreSQL chỉ lưu micro giây', '<code>Clock.tick(Clock.systemUTC(), Duration.ofNanos(1000))</code>'],
          ['Lỗi biên dịch hàng loạt <code>\';\' expected</code>', 'Tôi sửa tệp bằng thao tác chuỗi và dấu <code>}</code> đóng phương thức bị nuốt vào cuối một dòng chú thích', 'Dùng công cụ sửa có điểm neo duy nhất thay vì cắt chuỗi thô; chạy biên dịch ngay sau mỗi sửa'],
        ]),

        h('8. Điểm kiểm tra'),
        ul([
          '100 test xanh; tag <code>step-05</code>.',
          'Bạn tự gọi bằng <code>curl</code>: tạo bài, lấy ETag, sửa với ETag đúng (200), sửa lại với ETag cũ (412).',
          'Bạn giải thích được vì sao bản nháp của người khác là 404 còn bài đã đăng của người khác là 403.',
        ]),
      ],
      summary: [
        'Quy tắc quyền ở MỘT lớp Java thuần (<code>PostAccess</code>); nháp của người khác 404, bài đã đăng của người khác 403, admin xem nhưng không sửa.',
        'Chống mass assignment bằng DTO không có trường nhạy cảm; tác giả lấy từ token.',
        '<code>If-Match</code> + <code>@Version</code>: 428/412/409; test đua nhau chứng minh đúng một người thắng.',
        'Đồng hồ phải chạy theo micro giây vì <code>timestamptz</code> chỉ lưu micro giây: lỗi mà H2 sẽ che giấu.',
      ],
      exercises: [
        { title: 'Dựng bước 5 từ đầu', desc: 'Viết <code>PostAccess</code> và <code>PostAccessTest</code> TRƯỚC, rồi mới viết dịch vụ và controller. Chạy lại bảng 404/403 của mục 2 bằng test.', hint: 'Bắt đầu bằng test ma trận quyền: nó sẽ dẫn dắt thiết kế.' },
        { title: 'Phá để hiểu', desc: 'Cố ý bỏ <code>@Version</code> khỏi <code>Post</code> và chỉ giữ bước so sánh <code>If-Match</code>. Chạy test đua nhau 20 lần. Bạn thấy gì? Nó nói gì về việc cần hai lớp bảo vệ?', hint: 'Cả hai request cùng qua bước so sánh trước khi cái nào kịp ghi.' },
        { title: 'Thêm endpoint PATCH', desc: 'Thêm <code>PATCH /api/posts/{id}</code> chỉ đổi tiêu đề. Nó phải dùng cùng <code>PostAccess</code> và cùng <code>If-Match</code>. Có nên tách logic riêng không?', hint: 'Mọi đường sửa bài đều phải đi qua cùng kiểm tra quyền và kiểm soát đồng thời.' },
        { title: 'Tìm mass assignment ở nơi khác', desc: 'Xem lại các DTO ở bước 4: chúng có trường nào khách không nên điều khiển không? Viết test gửi thêm <code>id</code>, <code>createdAt</code>, <code>enabled</code> vào đăng ký.', hint: 'Bước 9 có test mẫu cho <code>role</code> và <code>enabled</code>.' },
      ],
      quiz: [
        { q: 'Vì sao bản nháp của người khác trả 404 mà không phải 403?', options: ['Vì 403 chậm hơn', 'Để không tiết lộ bài đó tồn tại: người gọi không được phép biết', 'Vì Spring chỉ có 404', 'Vì lỗi thời'], answer: 1, explain: '403 xác nhận tài nguyên tồn tại; với dữ liệu không công khai, điều đó là rò rỉ.' },
        { q: 'Vì sao cần cả so sánh <code>If-Match</code> lẫn <code>@Version</code>?', options: ['Thừa, chỉ cần một', 'So sánh If-Match bắt bản đã cũ; @Version bắt hai request đến cùng lúc cùng qua bước so sánh', 'Hibernate yêu cầu', 'Để tăng độ trễ'], answer: 1, explain: 'Một mình bước so sánh có cửa sổ đua; khoá lạc quan đóng nó ở tầng CSDL.' },
        { q: 'Vì sao đồng hồ được cắt về micro giây?', options: ['Cho dễ đọc', 'PostgreSQL timestamptz chỉ lưu micro giây; nếu không giá trị trả về ngay sau ghi khác giá trị đọc lại', 'Để nhanh hơn', 'Vì Java yêu cầu'], answer: 1, explain: 'Hai lần đọc cùng một bản ghi phải cho cùng một giá trị.' },
        { q: 'Mass assignment là gì và phòng thế nào?', options: ['Gán hàng loạt bản ghi', 'Client gửi thêm trường mà server nhận và ghi vào đối tượng (như authorId, status); phòng bằng DTO không có các trường đó', 'Một lỗi CSS', 'Gán quyền hàng loạt'], answer: 1, explain: 'Cho phép client điều khiển trường mà họ không nên điều khiển là lỗ hổng.' },
      ],
    },

    /* ═════════════════════════ BƯỚC 6 ═════════════════════════ */
    '78-6': {
      time: '180 phút', level: 'Tổng hợp', project: true,
      goals: [
        'Xây danh sách công khai có lọc theo thẻ, tìm kiếm, phân trang và sắp xếp an toàn',
        'Tránh N+1 và CHỨNG MINH bằng cách đếm số câu lệnh SQL thực sự gửi tới CSDL',
        'Tìm kiếm LIKE an toàn: escape ký tự đặc biệt, giới hạn độ dài',
        'Tách phía đọc và phía ghi; trả bản tóm tắt thay vì toàn bộ nội dung cho danh sách',
      ],
      blocks: [
        where('step-06', 'Sau bước này: 115 test xanh.'),
        ...window.BLOG.handsOn('step-06'),

        h('1. Phía đọc có những rủi ro riêng'),
        ul([
          '<strong>N+1</strong>: liệt kê 15 bài mà mỗi bài kích hoạt thêm truy vấn lấy tác giả và thẻ = 31 câu lệnh thay vì 3. Vô hình khi dữ liệu ít, thảm hoạ khi nhiều.',
          '<strong>Tìm kiếm</strong>: người dùng gõ <code>%</code> hay <code>_</code> và "tìm được mọi thứ"; một từ khoá dài 10 MB làm quá tải.',
          '<strong>Rò rỉ nháp</strong>: danh sách công khai chỉ được thấy bài đã đăng; thẻ phổ biến không được đếm bài nháp.',
          '<strong>Danh sách quá nặng</strong>: trả toàn bộ nội dung 50.000 ký tự của 50 bài là lãng phí.',
        ]),

        h('2. Điều kiện lọc ghép được: Specification'),
        file('step-06', 'src/main/java/com/acme/blog/post/PostSpecs.java', { from: 'final class PostSpecs', to: 'static Specification<Post> published' }),
        file('step-06', 'src/main/java/com/acme/blog/post/PostSpecs.java', { from: 'static Specification<Post> hasTag', to: '    static String escapeLike' }),
        file('step-06', 'src/main/java/com/acme/blog/post/PostSpecs.java', { from: 'static String escapeLike', to: '    }' }),
        ul([
          '<strong>Chỉ điều kiện nào CÓ tham số mới được thêm vào truy vấn.</strong> Cách viết một câu <code>where (:q is null or …)</code> là bẫy đã biết trên PostgreSQL (lỗi "could not determine data type of parameter" và kế hoạch truy vấn kém). <em>Tôi tránh nó ngay từ thiết kế dựa trên kinh nghiệm chung, chứ không tái hiện lỗi ở đây.</em>',
          '<strong>Escape <code>%</code>, <code>_</code>, <code>\\</code></strong> để người dùng tìm đúng chuỗi họ gõ. Test <code>searchTreatsPercentAndUnderscoreLiterally</code> chứng minh: tìm <code>%</code> chỉ ra bài chứa dấu <code>%</code>, không phải mọi bài.',
          '<strong>Giới hạn thật của <code>LIKE \'%x%\'</code></strong>: có dấu <code>%</code> ở đầu thì chỉ mục B-tree không dùng được: quét toàn bảng. Đủ cho dữ liệu nhỏ; lớn hơn cần full-text (<code>tsvector</code> + GIN) hoặc <code>pg_trgm</code> (bài tập).',
          '<code>lower()</code> theo ngôn ngữ của CSDL; <strong>tìm không dấu</strong> ("hoc" khớp "học") cần extension <code>unaccent</code>: chưa làm ở đây, ghi vào giới hạn đã biết.',
        ]),

        h('3. Repository: nạp tác giả bằng JOIN, thẻ theo lô'),
        file('step-06', 'src/main/java/com/acme/blog/post/PostRepository.java', { from: '/** Danh sách có phân trang', to: '    Page<Post> findAll' }),
        file('step-06', 'src/main/java/com/acme/blog/post/PostRepository.java', { from: 'Thẻ phổ biến: chỉ đếm bài ĐÃ ĐĂNG', to: '    List<TagCount> popularTags' }),
        p('<code>@EntityGraph(attributePaths = "author")</code> biến tác giả thành một <code>JOIN</code> trong chính truy vấn trang (<code>ManyToOne</code> nên không làm nhân bản dòng). Thẻ là <code>@ManyToMany</code> nên <strong>không</strong> JOIN FETCH (sẽ phân trang trong bộ nhớ, rất nguy hiểm); thay vào đó <code>@BatchSize(50)</code> ở bước 2 nạp thẻ của cả trang bằng <em>một</em> truy vấn.'),

        h('4. Dịch vụ phía đọc'),
        file('step-06', 'src/main/java/com/acme/blog/post/PostQueryService.java', { from: 'public PageResponse<PostSummary> listPublished', to: '    /** Chỉ bài CỦA NGƯỜI GỌI' }),
        file('step-06', 'src/main/java/com/acme/blog/post/PostSummary.java', { from: 'static String excerpt', to: '    }' }),
        ul([
          '<code>listMine</code> lấy điều kiện tác giả từ <code>me.id()</code> (danh tính đã xác thực), <strong>không bao giờ</strong> từ tham số: không có cách nào xem bài của người khác qua endpoint này.',
          'Danh sách trả <code>PostSummary</code> (đoạn trích 200 ký tự), không trả toàn bộ nội dung.',
          '<code>@Transactional(readOnly = true)</code>: mọi ánh xạ sang DTO diễn ra bên trong giao dịch (vì <code>open-in-view=false</code>, bước 1).',
        ]),

        h('5. Chứng minh không N+1 bằng số liệu'),
        p('"Tôi nghĩ nó không bị N+1" không phải bằng chứng. Hibernate có thống kê; ta bật nó trong cấu hình test và đếm:'),
        file('step-06', 'src/test/java/com/acme/blog/support/QueryCounter.java', { from: 'public class QueryCounter', to: '    public record Counted' }),
        file('step-06', 'src/test/java/com/acme/blog/post/PostReadTest.java', { from: 'void listingManyPostsWithTagsAndAuthorsUsesAConstantNumberOfQueries', to: '    // ───────────────────────── bài của tôi' }),
        note('15 bài, mỗi bài kèm tác giả và 3 thẻ, mà tổng số câu lệnh SQL <strong>tối đa 3</strong>: một truy vấn đếm tổng, một truy vấn trang (kèm tác giả bằng JOIN), một truy vấn nạp thẻ theo lô. Con số này <strong>không tăng khi số bài tăng</strong>; bị N+1 thì 15 bài cần cỡ 30 câu lệnh. Đây là loại test bạn nên có cho mọi danh sách.'),

        h('6. Thứ tự ổn định'),
        file('step-06', 'src/test/java/com/acme/blog/post/PostReadTest.java', { from: 'void pagingIsStableEvenWhenManyPostsShareTheSamePublishedAt', to: 'void sortingIsRestrictedToTheWhitelist' }),
        p('Ép 9 bài có cùng <code>published_at</code> rồi duyệt 3 trang: nhờ khoá phụ <code>id</code> (bước 3), mỗi bài xuất hiện đúng một lần. Thử xoá khoá phụ để thấy bài bị lặp/sót.'),

        h('7. Chuyện đã xảy ra khi tôi làm bước này'),
        table(['Triệu chứng', 'Nguyên nhân', 'Cách sửa'], [
          ['Lỗi biên dịch <code>cannot find symbol PageRequests</code> trong test', 'Quên <code>import</code>', 'Thêm import (trình biên dịch chỉ đúng dòng)'],
          ['Test tìm <code>q=100%25</code> trả về RỖNG dù bài "Đạt 100% chuẩn" tồn tại', '<code>MockMvc</code> coi chuỗi URI là mẫu và <strong>tự mã hoá lại</strong>: <code>%25</code> thành <code>%2525</code> nên tìm chuỗi <code>%25</code>', 'Viết ký tự thô <code>q=100%</code> và để MockMvc mã hoá. (Ứng dụng đúng; lỗi ở cách gọi trong test.)'],
        ]),
        p('Ngoài ra bước này <strong>xanh ngay lần đầu</strong> cho phần N+1 và phân trang ổn định: thiết kế đúng từ bước 2 (<code>@BatchSize</code>) và bước 3 (khoá phụ) trả lãi ở đây.'),

        h('8. Điểm kiểm tra'),
        ul([
          '115 test xanh; tag <code>step-06</code>.',
          'Bạn chạy lại test N+1 sau khi cố ý bỏ <code>@EntityGraph</code> (hoặc <code>@BatchSize</code>) và thấy số câu lệnh tăng; rồi khôi phục.',
          'Gõ <code>q=%</code> hoặc <code>q=_</code> không trả mọi bài.',
        ]),
      ],
      summary: [
        'Specification chỉ thêm điều kiện khi có tham số; LIKE escape <code>% _ \\</code>; từ khoá có trần độ dài; <code>%x%</code> không dùng được chỉ mục B-tree.',
        '<code>@EntityGraph</code> cho quan hệ nhiều-một (JOIN), <code>@BatchSize</code> cho quan hệ nhiều-nhiều; không JOIN FETCH collection khi phân trang.',
        'Chứng minh không N+1 bằng thống kê Hibernate: số câu lệnh KHÔNG tăng theo số dòng. Danh sách trả bản tóm tắt.',
      ],
      exercises: [
        { title: 'Dựng phía đọc từ đầu', desc: 'Viết <code>PostSpecs</code>, <code>PostQueryService</code>, controller và test. Viết test N+1 <em>trước</em> khi tối ưu để thấy nó đỏ (nhiều câu lệnh), rồi sửa cho xanh.', hint: 'Bỏ <code>@EntityGraph</code> và <code>@BatchSize</code> để thấy con số thật của N+1.' },
        { title: 'Full-text search', desc: 'Thêm migration <code>V3</code> tạo cột <code>tsvector</code> + chỉ mục GIN cho tiêu đề và nội dung (dùng cấu hình <code>simple</code>). Đổi <code>q</code> sang <code>websearch_to_tsquery</code>. So sánh <code>EXPLAIN ANALYZE</code> với <code>LIKE</code> trên 100.000 bài.', hint: 'Cần truy vấn native; phân trang với truy vấn native cần chú ý câu đếm.' },
        { title: 'Tìm không dấu', desc: 'Bật extension <code>unaccent</code> (cần quyền tạo extension) để "hoc" tìm thấy "học". Cân nhắc: extension có sẵn trên dịch vụ PostgreSQL quản lý bạn định dùng không?', hint: 'Cũng phải kiểm tra extension trong môi trường test (Testcontainers/Zonky).' },
        { title: 'Keyset pagination', desc: 'Thêm phân trang theo con trỏ <code>(publishedAt, id)</code> cho danh sách công khai, so sánh với OFFSET trên trang thứ 5.000.', hint: 'Keyset ổn định và nhanh hơn khi trang sâu, nhưng không nhảy tới trang tuỳ ý được.' },
      ],
      quiz: [
        { q: 'Vì sao thẻ dùng <code>@BatchSize</code> thay vì <code>JOIN FETCH</code> khi phân trang?', options: ['JOIN FETCH bị cấm', 'JOIN FETCH collection làm nhân bản dòng và buộc Hibernate phân trang trong bộ nhớ', 'BatchSize nhanh hơn luôn', 'Không có khác biệt'], answer: 1, explain: 'Phân trang trong bộ nhớ nạp toàn bộ dữ liệu rồi mới cắt: nguy hiểm.' },
        { q: 'Test N+1 khẳng định điều gì?', options: ['Truy vấn nhanh', 'Số câu lệnh SQL không tăng theo số dòng (tối đa 3 cho 15 bài)', 'Có chỉ mục', 'Không có lỗi'], answer: 1, explain: 'Bằng chứng đo được thay cho cảm giác.' },
        { q: 'Tìm <code>q=%</code> nên trả gì?', options: ['Mọi bài', 'Chỉ bài chứa ký tự % (đã escape)', 'Lỗi 500', 'Không gì cả'], answer: 1, explain: 'Người dùng tìm đúng chuỗi họ gõ; ký tự đặc biệt của LIKE phải được escape.' },
        { q: 'Vì sao <code>listMine</code> không nhận tham số <code>authorId</code>?', options: ['Cho ngắn', 'Điều kiện tác giả đến từ danh tính đã xác thực; nếu nhận từ tham số thì xem được bài của người khác (BOLA)', 'Vì JPA', 'Vì chậm'], answer: 1, explain: 'Danh tính luôn từ token, không từ tham số.' },
      ],
    },

  });
})();
