-- MySQL dump 10.13  Distrib 8.0.43, for Win64 (x86_64)
--
-- Host: localhost    Database: ntu_digital_library
-- ------------------------------------------------------
-- Server version	8.0.43

/*!40101 SET @OLD_CHARACTER_SET_CLIENT=@@CHARACTER_SET_CLIENT */;
/*!40101 SET @OLD_CHARACTER_SET_RESULTS=@@CHARACTER_SET_RESULTS */;
/*!40101 SET @OLD_COLLATION_CONNECTION=@@COLLATION_CONNECTION */;
/*!50503 SET NAMES utf8 */;
/*!40103 SET @OLD_TIME_ZONE=@@TIME_ZONE */;
/*!40103 SET TIME_ZONE='+00:00' */;
/*!40014 SET @OLD_UNIQUE_CHECKS=@@UNIQUE_CHECKS, UNIQUE_CHECKS=0 */;
/*!40014 SET @OLD_FOREIGN_KEY_CHECKS=@@FOREIGN_KEY_CHECKS, FOREIGN_KEY_CHECKS=0 */;
/*!40101 SET @OLD_SQL_MODE=@@SQL_MODE, SQL_MODE='NO_AUTO_VALUE_ON_ZERO' */;
/*!40111 SET @OLD_SQL_NOTES=@@SQL_NOTES, SQL_NOTES=0 */;

--
-- Table structure for table `ai_document_insights`
--

DROP TABLE IF EXISTS `ai_document_insights`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `ai_document_insights` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `document_id` bigint NOT NULL,
  `summary` text COLLATE utf8mb4_unicode_ci,
  `extracted_keywords` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `generated_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `document_id` (`document_id`),
  CONSTRAINT `fk_ai_document` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `ai_document_insights`
--

LOCK TABLES `ai_document_insights` WRITE;
/*!40000 ALTER TABLE `ai_document_insights` DISABLE KEYS */;
INSERT INTO `ai_document_insights` VALUES (1,1,'Sinh viên Ngành: Công nghệ thông tin Loại hình đào tạo: Chính quy 2. Tên đề tài, nền tảng công nghệ - Tên đề tài: Xây dựng hệ thống quản lý thư viện số trường Đại học Nguyễn Trãi - Nền tảng công nghệ: ReactJs – Java Spring boot – MySQL – MinIO – Gemini API 2. Nội dung dự kiến thực hiện - Khảo sát, phân tích yêu cầu và xây dựng mô hình nghiệp vụ cho hệ thống quản lý thư viện số tại trường Đại học Nguyễn Trãi. - Phân tích, thiết kế kiến trúc hệ thống phần mềm, thiết kế cơ sở dữ liệu (ERD) và thiết kế giao diện người dùng (UI/UX). - Xây dựng các chức năng cốt lõi: Quản lý người dùng (Admin, Thủ thư, Độc giả), quản lý danh mục sách vật lý và lưu trữ tài liệu số (PDF/EPUB) độc lập thông qua Object Storage (MinIO). - Phát triển luồng nghiệp vụ thư viện: Đăng ký mượn/trả sách, gia hạn, quản lý phí phạt và đọc tài liệu trực tuyến.','Đồ án tốt nghiệp, Thư viện số, Đại học Nguyễn Trãi, Spring Boot, ReactJS, Cơ sở dữ liệu','2026-11-17 07:09:15'),(2,4,'Qui định chung Đồ án tốt nghiệp (ĐATN) phải được trình bày khúc chiết, ngắn gọn từ 60-80 trang (tính từ chương 1, không tính phụ lục) và được đánh máy, in laser một mặt trên giấy khổ A4 (210 x 297mm). Nếu trong ĐATN có sử dụng tài liệu của người khác (như trích dẫn, bảng biểu, đồ thị, ...) nhất thiết phải ghi rõ tài liệu đã tham khảo 2. Bố cục báo cáo Tham khảo phụ lục: PL05. Mẫu_ĐATN, có các nội dung sau - Trang bìa chính: có khung, bìa cứng màu xanh, in chữ nhũ vàng - Trang bìa phụ: không có khung, nội dung như trang bìa chính - LỜI CẢM ƠN - TÓM TẮT NỘI DUNG ĐỒ ÁN - MỤC LỤC - DANH MỤC HÌNH VẼ - DANH MỤC BẢNG - DANH MỤC TỪ VIẾT TẮT - MỞ ĐẦU (1-3 trang) - CHƯƠNG 1. TỔNG QUAN ĐỀ TÀI VÀ NỀN TẢNG CÔNG NGHỆ (từ 15 - 20 trang) - CHƯƠNG 2. PHÂN TÍCH THIẾT KẾ HỆ THỐNG (từ 15 - 20 trang) - CHƯƠNG 3. THUẬT TOÁN VÀ CƠ SỞ DỮ LIỆU (từ 15 - 20 trang) - CHƯƠNG 4. KẾT QUẢ THỰC NGHIỆM (từ 15 - 20 trang) - KẾT LUẬN (tối đa 02 trang) - TÀI LIỆU THAM KHẢO - PHỤ LỤC (nếu có). Trường hợp cụ thể theo yêu cầu của GVHD 3. Quy định trình bày 3.1. Quy định khổ giấy, căn lề, đánh số trang - Top: 2 cm, Bottom: 2 cm, Left: 3 cm, Right: 2 cm - Header và footer là 1,27 cm - Font: Unicode - Font chữ: Times New Roman - Kích thước: 13 - Chế độ dãn dòng: 1,2 lines 2 PHỤ LỤC 2 - Dãn dòng (paragraph): trên (before): 6pt; dưới (after): 6pt - Đánh số trang: đánh số ở giữa trang (cỡ chữ = 13).','Đồ án tốt nghiệp, Khoa CNTT, Cơ sở dữ liệu, Quy định trình bày, Bố cục báo cáo','2026-11-17 01:42:50'),(3,5,'GIỚI THIỆU VỀ DOANH NGHIỆP ........................................................ Công ty TNHH VTI Education ....................................................................... Lịch sử hình thành và phát triển ................................................................ Giá trị cốt lõi, tầm nhìn, sứ mệnh .............................................................. Cơ cấu tổ chức ................................................................................................. Ban Giám đốc (Board of Directors) .......................................................... Khối Đào tạo và Học thuật (Academic & Training Department) ............. Khối Quan hệ Đối tác và Tuyển dụng (Corporate Partnership) ................ Khối Tuyển sinh học viên (Admissions & Student Success) .................... Khối Văn phòng (Back-office) .................................................................. Chương trình đào tạo ....................................................................................... Khối ngành Lập trình (Phát triển phần mềm) ...........................................','Đại học Nguyễn Trãi, Cơ sở dữ liệu, Phần mềm','2026-11-17 06:28:44'),(5,11,'TỔNG QUAN ĐỀ TÀI VÀ NỀN TẢNG CÔNG NGHỆ (từ 15 - 20 trang) - CHƯƠNG 2. KẾT QUẢ THỰC NGHIỆM (từ 15 - 20 trang) - KẾT LUẬN (tối đa 02 trang) - TÀI LIỆU THAM KHẢO - PHỤ LỤC (nếu có). Quy định khổ giấy, căn lề, đánh số trang - Top: 2 cm, Bottom: 2 cm, Left: 3 cm, Right: 2 cm - Header và footer là 1,27 cm - Font: Unicode - Font chữ: Times New Roman - Kích thước: 13 - Chế độ dãn dòng: 1,2 lines PHỤ LỤC 2 - Dãn dòng (paragraph): trên (before): 6pt; dưới (after): 6pt - Đánh số trang: đánh số ở giữa trang (cỡ chữ = 13). TT Trường Kiểu dữ liệu Ràng buộc Mô tả 1 Id Int Khóa chính (PK) Mã nhà xuất bản 2 Name Varchar(255) Duy nhất (UQ) Tên nhà xuất bản - Tên Hình <số chương>.<số thứ tự>.<tên hình> - Hình thức: Phía dưới hình, chữ nghiêng, căn giữa dưới các hình Hình 3.2. Phương Lan, Giáo trình Phân tích và Thiết kế hệ thống thông tin, NXB Giáo Dục, 2018 [3].','Đồ án tốt nghiệp, Cơ sở dữ liệu, Phân tích thiết kế hệ thống, Quy định trình bày, Bố cục báo cáo','2026-12-22 02:07:18');
/*!40000 ALTER TABLE `ai_document_insights` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `borrow_records`
--

DROP TABLE IF EXISTS `borrow_records`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `borrow_records` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `borrow_date` datetime(6) NOT NULL,
  `due_date` datetime(6) NOT NULL,
  `note` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `return_date` datetime(6) DEFAULT NULL,
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL,
  `document_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `FK8sp93t6wqn7qjhhtku38lpwxo` (`document_id`),
  KEY `FKe5k0iaamaypstfhuluoa40yom` (`user_id`),
  CONSTRAINT `FK8sp93t6wqn7qjhhtku38lpwxo` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`),
  CONSTRAINT `FKe5k0iaamaypstfhuluoa40yom` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB AUTO_INCREMENT=3 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `borrow_records`
--

LOCK TABLES `borrow_records` WRITE;
/*!40000 ALTER TABLE `borrow_records` DISABLE KEYS */;
INSERT INTO `borrow_records` VALUES (1,'2026-12-15 14:42:48.050972','2026-12-29 14:42:48.050972','bản cứng','2026-12-15 15:03:37.588662','RETURNED',1,1),(2,'2026-12-15 15:03:38.813518','2026-12-22 15:03:38.813518','Sinh viên đăng ký mượn trực tuyến (7 ngày)','2026-12-15 15:03:40.802252','RETURNED',4,1);
/*!40000 ALTER TABLE `borrow_records` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `categories`
--

DROP TABLE IF EXISTS `categories`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `categories` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `description` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB AUTO_INCREMENT=7 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `categories`
--

LOCK TABLES `categories` WRITE;
/*!40000 ALTER TABLE `categories` DISABLE KEYS */;
INSERT INTO `categories` VALUES (1,'Công nghệ thông tin',NULL),(2,'Quản trị kinh doanh',NULL),(3,'Tài chính - Ngân hàng',NULL),(4,'Thiết kế đồ họa',NULL),(5,'Ngôn ngữ Anh',NULL),(6,'Du lịch','');
/*!40000 ALTER TABLE `categories` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `document_files`
--

DROP TABLE IF EXISTS `document_files`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `document_files` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `document_id` bigint NOT NULL,
  `file_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `minio_object_name` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `file_format` varchar(20) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `file_size` bigint DEFAULT NULL,
  `uploaded_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `minio_object_name` (`minio_object_name`),
  KEY `fk_file_document` (`document_id`),
  CONSTRAINT `fk_file_document` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `document_files`
--

LOCK TABLES `document_files` WRITE;
/*!40000 ALTER TABLE `document_files` DISABLE KEYS */;
INSERT INTO `document_files` VALUES (1,1,'PL03_Đề cương ĐATN_2026.pdf','pdfs/77907185-d80a-44a7-8054-9f8d25f7c92c.pdf','PDF',195626,'2026-10-27 06:26:46'),(4,4,'PL02.Quy dinh trinh bay ĐATN.2026.pdf','pdfs/4ede97d2-8e84-4c84-a522-2fcee62596c4.pdf','PDF',307128,'2026-11-17 01:00:33'),(5,5,'NguyenVanKien-2310900054-K23CNT2-TTDN.pdf','pdfs/b956a559-032f-4c68-a366-683086cd746f.pdf','PDF',4243178,'2026-11-17 06:28:31'),(7,7,'PL02.Quy dinh trinh bay ĐATN.2026.pdf','pdfs/69f38f38-3383-4ad6-b1f9-f6707f3029b1.pdf','PDF',307128,'2026-11-23 07:44:35'),(8,8,'PL02.Quy dinh trinh bay ĐATN.2026.pdf','pdfs/a85c2e91-f0d7-4df7-a0b4-fc7ef57dc02b.pdf','PDF',307128,'2026-11-23 07:45:04'),(10,10,'PL02.Quy dinh trinh bay ĐATN.2026.pdf','pdfs/4a50bf80-5942-4451-9e54-9111716901e3.pdf','PDF',307128,'2026-11-30 04:14:11'),(11,11,'PL02.Quy dinh trinh bay ĐATN.2026 (1).pdf','pdfs/75c5a70f-a658-434c-b2cc-4d272e9746e0.pdf','PDF',307128,'2026-12-22 02:07:08');
/*!40000 ALTER TABLE `document_files` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `documents`
--

DROP TABLE IF EXISTS `documents`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `documents` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `title` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `author` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `publisher` varchar(150) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `publish_year` int DEFAULT NULL,
  `category_id` int DEFAULT NULL,
  `thumbnail_url` varchar(255) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `view_count` int DEFAULT '0',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `access_type` varchar(30) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  `license_type` varchar(100) COLLATE utf8mb4_unicode_ci DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_document_category` (`category_id`),
  CONSTRAINT `fk_document_category` FOREIGN KEY (`category_id`) REFERENCES `categories` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB AUTO_INCREMENT=12 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `documents`
--

LOCK TABLES `documents` WRITE;
/*!40000 ALTER TABLE `documents` DISABLE KEYS */;
INSERT INTO `documents` VALUES (1,'Đồ án Hệ thống thư viện số','Nguyễn Văn Kiên ',NULL,NULL,1,NULL,21,'2026-10-27 06:26:46',NULL,NULL),(4,'ABC','A','ĐH Nguyễn Trãi',2026,5,NULL,5,'2026-11-17 01:00:33',NULL,NULL),(5,'Thực tập tốt nghiệp VTI Academy ','Nguyễn Văn Kiên','ĐH Nguyễn Trãi',2026,1,NULL,3,'2026-11-17 06:28:31',NULL,NULL),(7,'QTKD','ABC','ĐH Nguyễn Trãi',2026,2,NULL,2,'2026-11-23 07:44:35','OPEN_ACCESS','CC BY 4.0 (Tài liệu mở)'),(8,'TKDH','ad','ĐH Nguyễn Trãi',2026,4,NULL,0,'2026-11-23 07:45:04','OPEN_ACCESS','CC BY 4.0 (Tài liệu mở)'),(10,'ADC','ADC','ĐH Nguyễn Trãi',2026,1,NULL,0,'2026-11-30 04:14:11','DRM_RESTRICTED','Bản quyền nội bộ NTU'),(11,'Du lịch','Nguyễn Văn A','NXB Đại học Quốc gia',2026,6,NULL,1,'2026-12-22 02:07:08','DRM_RESTRICTED','Bản quyền nội bộ NTU');
/*!40000 ALTER TABLE `documents` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `reading_sessions`
--

DROP TABLE IF EXISTS `reading_sessions`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `reading_sessions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `document_id` bigint NOT NULL,
  `start_time` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  `last_ping_time` timestamp NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  `presigned_url` text COLLATE utf8mb4_unicode_ci,
  `expires_at` timestamp NULL DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `fk_session_user` (`user_id`),
  KEY `fk_session_document` (`document_id`),
  CONSTRAINT `fk_session_document` FOREIGN KEY (`document_id`) REFERENCES `documents` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_session_user` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB AUTO_INCREMENT=11 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `reading_sessions`
--

LOCK TABLES `reading_sessions` WRITE;
/*!40000 ALTER TABLE `reading_sessions` DISABLE KEYS */;
INSERT INTO `reading_sessions` VALUES (1,1,1,'2026-11-05 07:08:44','2026-12-15 08:02:37','http://127.0.0.1:9000/ntu-digital-library/pdfs/77907185-d80a-44a7-8054-9f8d25f7c92c.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261215%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261215T080236Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=3ba85729bf7fb210494d27e6dc8476c14624709394eea3c6d7bababaade780ec','2026-12-15 08:17:37'),(2,4,1,'2026-11-17 00:59:10','2026-12-15 07:08:11','http://127.0.0.1:9000/ntu-digital-library/pdfs/77907185-d80a-44a7-8054-9f8d25f7c92c.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261215%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261215T070811Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=3cfc640c2654abf37e1f7bfad082a6549ec491f819e9aeebd1e05d69a980f9d6','2026-12-15 07:23:11'),(3,4,4,'2026-11-17 01:00:37','2026-11-17 01:08:50','http://127.0.0.1:9000/ntu-digital-library/pdfs/4ede97d2-8e84-4c84-a522-2fcee62596c4.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261117%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261117T010850Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=78595ec4cd3b4e357732a42afb317075451303ced56c9aff7e3c9b2f604e8b78','2026-11-17 01:23:50'),(4,1,4,'2026-11-17 01:42:47','2026-12-22 02:03:59','http://127.0.0.1:9000/ntu-digital-library/pdfs/4ede97d2-8e84-4c84-a522-2fcee62596c4.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261222%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261222T020359Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=0fdde9d7deddd30ac3ea26e10234c764cc72af75f16920d1bad479784f4c7d3d','2026-12-22 02:18:59'),(5,4,5,'2026-11-17 06:28:38','2026-11-17 06:33:25','http://127.0.0.1:9000/ntu-digital-library/pdfs/b956a559-032f-4c68-a366-683086cd746f.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261117%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261117T063325Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=f075f8552563a745d94aa2d4ec8de8b0e690c74380315d330b561e3057d1b710','2026-11-17 06:48:25'),(7,3,1,'2026-11-30 04:10:03','2026-11-30 04:11:18','http://127.0.0.1:9000/ntu-digital-library/pdfs/77907185-d80a-44a7-8054-9f8d25f7c92c.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261130%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261130T041118Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=63d849c9b02c7fba05e82dbece45905f5a936dc751fa7496c4f205f8ee01d7ac','2026-11-30 04:26:18'),(8,4,7,'2026-12-15 07:09:12','2026-12-15 07:09:12','http://127.0.0.1:9000/ntu-digital-library/pdfs/69f38f38-3383-4ad6-b1f9-f6707f3029b1.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261215%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261215T070912Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=66b7e65ad6c1dcce9ef0350e07fcf5dda029f86af7971e30dea055a69fcf93a8','2026-12-15 07:24:12'),(9,1,7,'2026-12-15 07:50:50','2026-12-15 07:50:50','http://127.0.0.1:9000/ntu-digital-library/pdfs/69f38f38-3383-4ad6-b1f9-f6707f3029b1.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261215%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261215T075049Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=191ef11714c96d89c0a8bfbe3efea43bcff1b7ba9e2b4ad7d25d6cbc6bf8f0ab','2026-12-15 08:05:50'),(10,3,11,'2026-12-22 02:07:15','2026-12-22 02:07:15','http://127.0.0.1:9000/ntu-digital-library/pdfs/75c5a70f-a658-434c-b2cc-4d272e9746e0.pdf?X-Amz-Algorithm=AWS4-HMAC-SHA256&X-Amz-Credential=minioadmin%2F20261222%2Fus-east-1%2Fs3%2Faws4_request&X-Amz-Date=20261222T020714Z&X-Amz-Expires=900&X-Amz-SignedHeaders=host&X-Amz-Signature=5cf533523d641087778aa3489a15844ca1c33d9f78bfe4c151214ba4ab76007d','2026-12-22 02:22:15');
/*!40000 ALTER TABLE `reading_sessions` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Table structure for table `users`
--

DROP TABLE IF EXISTS `users`;
/*!40101 SET @saved_cs_client     = @@character_set_client */;
/*!50503 SET character_set_client = utf8mb4 */;
CREATE TABLE `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_code` varchar(50) COLLATE utf8mb4_unicode_ci NOT NULL COMMENT 'Mã SV / Mã GV',
  `full_name` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `email` varchar(100) COLLATE utf8mb4_unicode_ci NOT NULL,
  `password_hash` varchar(255) COLLATE utf8mb4_unicode_ci NOT NULL,
  `role` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'STUDENT' COMMENT 'STUDENT, LECTURER, LIBRARIAN, ADMIN',
  `status` varchar(20) COLLATE utf8mb4_unicode_ci NOT NULL DEFAULT 'ACTIVE' COMMENT 'ACTIVE, INACTIVE, LOCKED',
  `created_at` timestamp NULL DEFAULT CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_code` (`user_code`),
  UNIQUE KEY `email` (`email`)
) ENGINE=InnoDB AUTO_INCREMENT=6 DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
/*!40101 SET character_set_client = @saved_cs_client */;

--
-- Dumping data for table `users`
--

LOCK TABLES `users` WRITE;
/*!40000 ALTER TABLE `users` DISABLE KEYS */;
INSERT INTO `users` VALUES (1,'SV2026001','Nguyễn Văn Kiên','kiennv@ntu.edu.vn','$2a$10$cCOsdlj.y9xidgcfdSHUrOLvqJt78ueFxGq/jBf5akExEpljfz4SC','STUDENT','ACTIVE','2026-11-05 07:04:35'),(2,'GV2026001','TS. Trần Văn Giảng','giangtv@ntu.edu.vn','$2a$10$rWYsrS8iFbPdynyE7iyf/OliWqfZ4VsgcI5nY6xxhgI57cWXj.9gW','LECTURER','ACTIVE','2026-11-17 00:56:48'),(3,'TT2026001','Lê Thị Thủ Thư','thuthu@ntu.edu.vn','$2a$10$Ec77JZWQijzEb1W.Og3Vt.tiiEmSs8ZvUgYSaTCmBTsrwZi.ph5qq','LIBRARIAN','ACTIVE','2026-11-17 00:56:48'),(4,'AD2026001','Quản Trị Hệ Thống','admin@ntu.edu.vn','$2a$10$h/m.uYsL4jwLIcrtrHkEGuljJlpsvhhf6bjFoX3hIwhVpDbFBRbuW','ADMIN','ACTIVE','2026-11-17 00:56:48'),(5,'12345678','ABC','a@gmail.com','$2a$10$87LUsw5Wv/jqa49a/zKSc.gTzyHxtjC1V70IZipgEnvHLc8.giCmW','STUDENT','ACTIVE','2026-11-30 04:24:25');
/*!40000 ALTER TABLE `users` ENABLE KEYS */;
UNLOCK TABLES;

--
-- Dumping routines for database 'ntu_digital_library'
--
/*!40103 SET TIME_ZONE=@OLD_TIME_ZONE */;

/*!40101 SET SQL_MODE=@OLD_SQL_MODE */;
/*!40014 SET FOREIGN_KEY_CHECKS=@OLD_FOREIGN_KEY_CHECKS */;
/*!40014 SET UNIQUE_CHECKS=@OLD_UNIQUE_CHECKS */;
/*!40101 SET CHARACTER_SET_CLIENT=@OLD_CHARACTER_SET_CLIENT */;
/*!40101 SET CHARACTER_SET_RESULTS=@OLD_CHARACTER_SET_RESULTS */;
/*!40101 SET COLLATION_CONNECTION=@OLD_COLLATION_CONNECTION */;
/*!40111 SET SQL_NOTES=@OLD_SQL_NOTES */;

-- Dump completed on 2026-12-23 10:44:53
