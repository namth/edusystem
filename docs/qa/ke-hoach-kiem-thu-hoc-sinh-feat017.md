# Kế hoạch kiểm thử tay phân hệ học sinh sau FEAT-017

> Lập 2026-11-24, sau khi FEAT-017 lên production (`docs/15` §6). Bổ sung cho `checklist-production.md` §4, tập trung vào những gì FEAT-017 và đợt chuyển dữ liệu có thể làm hỏng.

## 1. Mục tiêu

- Học sinh làm được **mọi dạng câu** trên màn mới (mỗi phần một màn), điểm đúng, xem lại đúng.
- Dữ liệu đã chuyển (704 phần, 1088 câu) hiển thị đúng: lời dẫn, ngữ cảnh, ảnh, audio, đánh số.
- Tìm chỗ **cần chỉnh thêm** về trải nghiệm (không chỉ lỗi), ghi lại theo mục 6.

Phạm vi: SCR-10 → SCR-16. Ngoài phạm vi: trình soạn của giáo viên (chỉ dùng để giao đề và xoá câu ở ca K3).

## 2. Chuẩn bị

1. **Tài khoản:** một GV thử và hai HS thử (HS-A làm trên máy tính, HS-B làm trên điện thoại). Không dùng tài khoản học sinh thật. Mọi bài nộp thử sẽ nằm trong DB production, ghi lại để dọn sau.
2. **Lớp thử:** GV tạo lớp "QA FEAT-017", cho HS-A và HS-B vào bằng mã lớp.
3. **Giao bài:** gắn các đề / bài học ở mục 3 vào lộ trình lớp. Đề `test_full_4skills_2026` để `max_attempts` ≥ 2 (cần làm lại).
4. **Thiết bị:** Chrome máy tính (**C**), Safari iPhone (**S**), Chrome Android (**A**). Ca có ghi "(mọi thiết bị)" thì làm đủ ba.
5. Mở DevTools ở Chrome máy tính, tab Network và Console, suốt buổi kiểm.

## 3. Bộ đề mẫu (đã chọn từ dữ liệu production)

| Mã | Loại | Vì sao chọn |
| :--- | :--- | :--- |
| `test_full_4skills_2026` | Đề | 17 phần, đủ 16 dạng câu, có 1 phần chỉ đọc, có Writing / Speaking chấm AI. **Đề chính** |
| `exam_ej_22604` | Đề | Listening Cambridge "Listen and choose A, B or C": 5 phần dùng **chung một mp3**, mỗi phần một tranh |
| `exam_1795441556198_7cy3` | Đề | 22 phần / 35 câu, có điền ô, trắc nghiệm, sắp xếp (đề AI nhập, nhiều câu bị tách ý) |
| `exam_1791336480524_wc47` | Đề | Có phần chỉ đọc + nhiều trắc nghiệm tách từ câu gom ý cũ |
| `exam_ej_21733` | Đề | Nối (Reading matching) |
| `exam_ej_21822` | Đề | Nối có audio (Listening matching) |
| `exam_ej_21549` | Đề | Flashcard viết (WRITING_FLASHCARD_SET) |
| `exam_1791305723476_bjcb` | Đề | "English Proficiency Test": từng mang mã dạng lạ, đã chuyển sang `READING_MC` ngày 02/12 (xem 5.1) |
| `lsn_fa55c7f4-e457-430d-b98f-bef759eb263b` | Bài học | 6 phần Yes / No có tranh |
| `lsn_952881cf-97df-493a-9cad-b53749610a3c` | Bài học | Flashcard nghe, viết từ |
| `lsn_e017003c-947c-43c1-ad5a-c6959da56573` | Bài học | 22 phần / 35 câu (bản bài học của đề `7cy3`) |

## 4. Các ca kiểm

Ưu tiên: **P0** làm trước, có lỗi P0 thì báo ngay, không cần đợi làm hết.

### A. Hiển thị theo phần — P0 (dùng `test_full_4skills_2026`)
| # | Bước | Kỳ vọng | C | S | A |
| :--- | :--- | :--- | :-: | :-: | :-: |
| A1 | Mở đề, đi lần lượt từng màn | Mỗi phần một màn đúng thứ tự; lời dẫn in đậm ở đầu; ngữ cảnh (chữ / ảnh / audio) hiện trên câu | | | |
| A2 | Xem số câu | Đánh số liên tục qua các phần; câu điền nhiều ô hiện dải "7–11" ở đầu câu và trên ô điều hướng | | | |
| A3 | Màn phần chỉ đọc | Chỉ có lời dẫn / ngữ cảnh và nút **Tiếp tục**; ô điều hướng là biểu tượng sách, không bị tính "chưa làm" | | | |
| A4 | Bảng câu hỏi | Bấm số nào nhảy đúng màn chứa câu đó; đếm "x/y đã làm" khớp số câu thật | | | |
| A5 | Ảnh trong ngữ cảnh (`exam_ej_22604`, bài học Yes / No) | Ảnh không vỡ, không tràn màn điện thoại, không 404 trong Network | | | |
| A6 | Đề nhiều câu tách ý (`7cy3`, `wc47`) | Mỗi ý cũ thành một câu riêng có số riêng; đề bài chung nằm ở lời dẫn phần, không bị lặp ở từng câu | | | |

### B. Từng dạng câu — P0 (mọi thiết bị)
| # | Dạng | Thao tác | Kỳ vọng |
| :--- | :--- | :--- | :--- |
| B1 | Trắc nghiệm (Reading / Listening MC) | Bấm đáp án; phím 1–4, A–D | Chọn được, đổi được; phím tắt chỉ tác động câu đang làm |
| B2 | Điền ô có kho từ | **Kéo** từ vào ô; kéo ô này sang ô khác; kéo ngược về kho; **bấm** từ để điền | Đổi chỗ đúng; từ đã dùng mờ đi; trên điện thoại kéo bằng ngón tay được, trang không cuộn theo |
| B3 | Điền ô chọn trong ô (dropdown) | Chọn từ trong mỗi ô | Mỗi ô có danh sách riêng (có từ nhiễu riêng) |
| B4 | Điền ô gõ tự do | Gõ, xoá, gõ dấu tiếng Việt / chữ hoa | Không mất chữ; bàn phím điện thoại không che ô đang gõ |
| B5 | Sắp xếp từ / sắp xếp câu | Kéo mảnh vào dòng, đổi thứ tự trong dòng, kéo ra ngoài; thử cả bấm | Thứ tự hiển thị = thứ tự sẽ nộp; cụm có ` / ` không bị tách vụn |
| B6 | Nối (`ej_21733`, `ej_21822`) | Nối từng cặp, đổi cặp | Mỗi cặp tính một số câu; nối lại thì cặp cũ bị gỡ |
| B7 | Flashcard (`ej_21549`, bài học flashcard) | Nghe / xem thẻ, viết từ | Audio thẻ phát được; ô viết nhận chữ |
| B8 | Trả lời ngắn, viết lại câu, bài luận | Gõ câu trả lời dài | Không mất chữ khi chuyển màn rồi quay lại |
| B9 | Nói (đọc to, nói theo chủ đề) | Cấp quyền micro, ghi, nghe lại, ghi lại | Ghi được trên Safari iPhone; từ chối quyền thì có hướng dẫn rõ |

### C. Audio — P0
| # | Bước | Kỳ vọng / điều cần ghi nhận |
| :--- | :--- | :--- |
| C1 | `exam_ej_22604`: phát mp3 ở màn 1, sang màn 2 | **Ghi lại hành vi:** audio tiếp tục, dừng, hay phát lại từ đầu? Cả 5 màn dùng chung một file — nếu mỗi màn bắt nghe lại từ đầu thì đây là điểm cần chỉnh (xem 5.2) |
| C2 | Thanh audio cố định ở đề nghe | Không che câu trả lời trên điện thoại |
| C3 | Safari iPhone | Bấm phát được (không tự phát); khoá màn hình rồi mở lại vẫn điều khiển được |

### D. Lưu nháp, thời gian, nộp — P0
| # | Bước | Kỳ vọng |
| :--- | :--- | :--- |
| D1 | Làm dở 5 câu nhiều dạng (có kéo thả), tải lại trang | Đáp án còn nguyên, kể cả thứ tự đã sắp xếp và từ đã kéo vào ô |
| D2 | Mở đề cùng lúc trên hai thiết bị bằng một HS | Ghi lại hành vi (bên nào thắng, có báo không) |
| D3 | Rời trang khi đang làm | Có cảnh báo |
| D4 | Để hết giờ (đề ngắn) | Tự nộp, không mất đáp án |
| D5 | Nộp đề có câu chưa làm | Có hộp xác nhận nêu số câu chưa làm |

### E. Chấm và xem lại — P0
| # | Bước | Kỳ vọng |
| :--- | :--- | :--- |
| E1 | Làm `test_full_4skills_2026` với đáp án **đúng hết** phần khách quan | Điểm khách quan tối đa; Writing / Speaking vào chờ AI |
| E2 | Làm lại với đáp án **sai có chủ đích** (sai 1 ô trong câu 5 ô, sai thứ tự sắp xếp, sai 1 cặp nối) | Chỉ trừ đúng số ý sai; tổng số câu ở trang kết quả = số câu ở bảng điều hướng |
| E3 | Mở xem lại bài (SCR-14) | Hiện theo phần, đúng thứ tự; đáp án đúng / sai từng ý; câu chấm AI có điểm và nhận xét |
| E4 | Đợi AI chấm xong | Chuông báo; trang kết quả cập nhật đủ điểm |

### F. Bài học và lộ trình — P1
| # | Bước | Kỳ vọng |
| :--- | :--- | :--- |
| F1 | Dashboard → lớp → lộ trình | Thấy các bài đã giao, khoá / mở đúng |
| F2 | Làm bài học Yes / No (`lsn_fa55…`) | Mỗi phần một màn, có kết quả từng câu; xong thì mục kế tiếp mở |
| F3 | Bài học 22 phần (`lsn_e017…`) | Đi hết không kẹt; tiến độ hiển thị hợp lý với bài dài |
| F4 | Làm lại bài học | Bắt đầu sạch, lượt cũ vẫn xem được |
| F5 | Tab Bảng điểm của lớp, trang Thống kê | Có điểm của các bài vừa làm |

### G. Bảo mật — P1 (Chrome máy tính, DevTools)
| # | Bước | Kỳ vọng |
| :--- | :--- | :--- |
| G1 | Xem response `/api/student/exams/<id>/content` và `/api/student/lessons/<id>` | Không có `correct_answer`, `sample_answer`, đáp án trong `stimulus_text` |
| G2 | HS-A mở URL đề không được giao / bài nộp của HS-B | Bị chặn (403 hoặc chuyển trang) |
| G3 | Console suốt buổi | Không có lỗi đỏ |

### H. Bố cục và trải nghiệm — P2
| # | Bước | Kỳ vọng / ghi nhận |
| :--- | :--- | :--- |
| H1 | Bài đọc dài (SPLIT) trên máy tính và điện thoại | Máy tính chia đôi; điện thoại thành 2 tab |
| H2 | Đề 22 phần trên điện thoại | Bảng câu hỏi dùng được, không quá dài; nút Tiếp / Trước dễ bấm |
| H3 | Cỡ chữ, chế độ toàn màn hình | Hoạt động |
| H4 | Cảm nhận chung | Ghi mọi chỗ khó hiểu, chậm, phải bấm thừa — đây là nguồn "cần chỉnh thêm" |

### K. Ca phối hợp với giáo viên — P1
| # | Bước | Kỳ vọng |
| :--- | :--- | :--- |
| K1 | HS-A đang làm `7cy3`, GV xoá một câu rồi lưu | HS-A nộp vẫn được, chấm các câu còn lại; xem lại vẫn thấy câu đã xoá (TC-P10) |
| K2 | GV sửa lời dẫn một phần | HS mở đề mới thấy lời dẫn mới |

### L. Đề mã dạng lạ — P0
| # | Bước | Kỳ vọng / ghi nhận |
| :--- | :--- | :--- |
| L1 | Mở `exam_1791305723476_bjcb` (và `exam_1791302518892_re4a`) | Mỗi câu hiện đủ 4 lựa chọn; nộp có điểm đúng theo đáp án; câu không có đề riêng thì lời dẫn của phần đủ để hiểu yêu cầu (xem 5.1) |

## 5. Nghi vấn đã thấy trước khi thử (từ dữ liệu)

1. **Mã dạng lạ:** 80 câu trong 2 đề "English Proficiency Test" (`exam_1791302518892_re4a`, `exam_1791305723476_bjcb`) dùng `READING_MULTIPLE_CHOICE` (đáp án dạng mảng `options`) và `READING_FILL_IN_BLANK`. Màn làm bài và bộ chấm chỉ nhận đuôi `_MC`, nên nhiều khả năng câu không hiện lựa chọn và chấm 0 điểm. Có từ trước FEAT-017. **Đã sửa 02/12/2026:** cả hai mã thực chất là trắc nghiệm 4 lựa chọn, đã chuyển hết 80 câu sang `READING_MC` bằng `scripts/fix-legacy-categories.ts` (docs/15 §6). Ca L1 kiểm lại trên màn học sinh.
2. **Audio lặp qua nhiều màn:** 7 cặp (đề, file audio) có cùng một mp3 ở nhiều phần liền nhau, ví dụ 5 đề Cambridge Listening (`exam_ej_22604`, `22492`, `23138`, `23748`, `23980`). Script tách vì mỗi câu có tranh riêng. Ca C1 sẽ cho biết có cần gộp lại thành một phần (tranh vào từng câu) hoặc giữ audio liền mạch giữa các màn.
3. **Đề có rất nhiều phần:** `exam_1791305723476_bjcb` có 33 phần cho 40 câu, `7cy3` có 22 phần cho 35 câu. Ca H2 / F3 xem học sinh có bị mệt vì bấm Tiếp quá nhiều không.

## 6. Ghi kết quả và xử lý

- Mỗi lỗi / điểm cần chỉnh ghi một dòng: **mã ca** (vd B2-S), **đề / màn**, **bước làm**, **thấy gì**, **mong muốn**, ảnh chụp nếu có.
- Gửi lại cho Claude theo từng đợt; Claude phân loại: lỗi code → `docs/11` §4; đổi hành vi → bàn rồi ghi DEC; lỗi dữ liệu → script sửa dữ liệu (chạy thử trước, như đợt FEAT-017).
- Xong buổi: liệt kê lớp thử, bài nộp thử để dọn.

Người kiểm: ____ · Ngày: ____ · Thiết bị: ____ · Kết luận: ____
