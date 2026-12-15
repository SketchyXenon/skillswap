-- SkillSwap MySQL export: complete schema from the configured local database.

-- All 24 physical tables use InnoDB; sample rows below are synthetic.

-- No live account data, passwords, authentication tokens, browser sessions, or admin logs are exported.

CREATE DATABASE IF NOT EXISTS `skillswap` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

USE `skillswap`;

SET NAMES utf8mb4;

SET FOREIGN_KEY_CHECKS = 0;



CREATE TABLE IF NOT EXISTS `achievements` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `code` varchar(50) NOT NULL,
  `name` varchar(100) NOT NULL,
  `description` longtext NOT NULL,
  `criteria` varchar(20) NOT NULL,
  `threshold` int unsigned NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `achievement_name_idx` (`name`),
  CONSTRAINT `achievements_chk_1` CHECK ((`threshold` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `ai_request_logs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `feature` varchar(30) NOT NULL,
  `outcome` varchar(15) NOT NULL,
  `model` varchar(60) NOT NULL,
  `prompt_tokens` int unsigned DEFAULT NULL,
  `completion_tokens` int unsigned DEFAULT NULL,
  `latency_ms` int unsigned NOT NULL,
  `error` varchar(120) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `user_id` bigint DEFAULT NULL,
  PRIMARY KEY (`id`),
  KEY `ai_request_logs_user_id_aa118677_fk_users_id` (`user_id`),
  CONSTRAINT `ai_request_logs_user_id_aa118677_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `ai_request_logs_chk_1` CHECK ((`prompt_tokens` >= 0)),
  CONSTRAINT `ai_request_logs_chk_2` CHECK ((`completion_tokens` >= 0)),
  CONSTRAINT `ai_request_logs_chk_3` CHECK ((`latency_ms` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `auth_group` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(150) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `auth_group_permissions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `group_id` int NOT NULL,
  `permission_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `auth_group_permissions_group_id_permission_id_0cd325b0_uniq` (`group_id`,`permission_id`),
  KEY `auth_group_permissio_permission_id_84c5c92e_fk_auth_perm` (`permission_id`),
  CONSTRAINT `auth_group_permissio_permission_id_84c5c92e_fk_auth_perm` FOREIGN KEY (`permission_id`) REFERENCES `auth_permission` (`id`),
  CONSTRAINT `auth_group_permissions_group_id_b120cbf9_fk_auth_group_id` FOREIGN KEY (`group_id`) REFERENCES `auth_group` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `auth_permission` (
  `id` int NOT NULL AUTO_INCREMENT,
  `name` varchar(255) NOT NULL,
  `content_type_id` int NOT NULL,
  `codename` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `auth_permission_content_type_id_codename_01ab375a_uniq` (`content_type_id`,`codename`),
  CONSTRAINT `auth_permission_content_type_id_2f476e4b_fk_django_co` FOREIGN KEY (`content_type_id`) REFERENCES `django_content_type` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `authtoken_token` (
  `key` varchar(40) NOT NULL,
  `created` datetime(6) NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`key`),
  UNIQUE KEY `user_id` (`user_id`),
  CONSTRAINT `authtoken_token_user_id_35299eff_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `django_admin_log` (
  `id` int NOT NULL AUTO_INCREMENT,
  `action_time` datetime(6) NOT NULL,
  `object_id` longtext,
  `object_repr` varchar(200) NOT NULL,
  `action_flag` smallint unsigned NOT NULL,
  `change_message` longtext NOT NULL,
  `content_type_id` int DEFAULT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `django_admin_log_content_type_id_c4bce8eb_fk_django_co` (`content_type_id`),
  KEY `django_admin_log_user_id_c564eba6_fk_users_id` (`user_id`),
  CONSTRAINT `django_admin_log_content_type_id_c4bce8eb_fk_django_co` FOREIGN KEY (`content_type_id`) REFERENCES `django_content_type` (`id`),
  CONSTRAINT `django_admin_log_user_id_c564eba6_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `django_admin_log_chk_1` CHECK ((`action_flag` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `django_content_type` (
  `id` int NOT NULL AUTO_INCREMENT,
  `app_label` varchar(100) NOT NULL,
  `model` varchar(100) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `django_content_type_app_label_model_76bd3d3b_uniq` (`app_label`,`model`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `django_migrations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `app` varchar(255) NOT NULL,
  `name` varchar(255) NOT NULL,
  `applied` datetime(6) NOT NULL,
  PRIMARY KEY (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `django_session` (
  `session_key` varchar(40) NOT NULL,
  `session_data` longtext NOT NULL,
  `expire_date` datetime(6) NOT NULL,
  PRIMARY KEY (`session_key`),
  KEY `django_session_expire_date_a5c62663` (`expire_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `password_reset_tokens` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `token_hash` varchar(64) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `expires_at` datetime(6) NOT NULL,
  `used_at` datetime(6) DEFAULT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `token_hash` (`token_hash`),
  KEY `password_re_user_id_13cacb_idx` (`user_id`,`expires_at`),
  CONSTRAINT `password_reset_tokens_user_id_0aeaaad3_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `programs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `code` varchar(20) NOT NULL,
  `name` varchar(100) NOT NULL,
  `is_active` tinyint(1) NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `code` (`code`),
  KEY `program_active_code_idx` (`is_active`,`code`),
  KEY `program_name_idx` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `recommendations` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `similarity_score` double NOT NULL,
  `generated_at` datetime(6) NOT NULL,
  `user_id` bigint NOT NULL,
  `skill_offer_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_recommendation` (`user_id`,`skill_offer_id`),
  KEY `recommendations_skill_offer_id_bc61801f_fk_skill_offers_id` (`skill_offer_id`),
  CONSTRAINT `recommendations_skill_offer_id_bc61801f_fk_skill_offers_id` FOREIGN KEY (`skill_offer_id`) REFERENCES `skill_offers` (`id`),
  CONSTRAINT `recommendations_user_id_2629d798_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `reviews` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `rating` smallint unsigned NOT NULL,
  `comment` longtext NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `reviewee_id` bigint NOT NULL,
  `reviewer_id` bigint NOT NULL,
  `session_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_review_per_session` (`session_id`,`reviewer_id`),
  KEY `reviews_reviewee_id_69698dc5_fk_users_id` (`reviewee_id`),
  KEY `reviews_reviewer_id_dbb954a8_fk_users_id` (`reviewer_id`),
  KEY `review_rating_created_idx` (`rating`,`created_at`),
  CONSTRAINT `reviews_reviewee_id_69698dc5_fk_users_id` FOREIGN KEY (`reviewee_id`) REFERENCES `users` (`id`),
  CONSTRAINT `reviews_reviewer_id_dbb954a8_fk_users_id` FOREIGN KEY (`reviewer_id`) REFERENCES `users` (`id`),
  CONSTRAINT `reviews_session_id_7e4ac092_fk_sessions_id` FOREIGN KEY (`session_id`) REFERENCES `sessions` (`id`),
  CONSTRAINT `reviews_chk_1` CHECK ((`rating` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `sessions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `direction` varchar(20) NOT NULL,
  `scheduled_at` datetime(6) NOT NULL,
  `duration_mins` smallint unsigned NOT NULL,
  `location` varchar(120) NOT NULL,
  `status` varchar(10) NOT NULL,
  `swap_request_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `sessions_swap_request_id_a60746db_fk_swap_requests_id` (`swap_request_id`),
  KEY `session_status_sched_idx` (`status`,`scheduled_at`),
  CONSTRAINT `sessions_swap_request_id_a60746db_fk_swap_requests_id` FOREIGN KEY (`swap_request_id`) REFERENCES `swap_requests` (`id`),
  CONSTRAINT `sessions_chk_1` CHECK ((`duration_mins` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `skill_needs` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` longtext NOT NULL,
  `embedding` json DEFAULT NULL,
  `skill_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_need_user_skill` (`user_id`,`skill_id`),
  KEY `skill_needs_skill_id_a63da792_fk_skills_id` (`skill_id`),
  CONSTRAINT `skill_needs_skill_id_a63da792_fk_skills_id` FOREIGN KEY (`skill_id`) REFERENCES `skills` (`id`),
  CONSTRAINT `skill_needs_user_id_08970b7b_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `skill_offers` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `description` longtext NOT NULL,
  `level` varchar(12) NOT NULL,
  `availability` varchar(120) NOT NULL,
  `embedding` json DEFAULT NULL,
  `is_active` tinyint(1) NOT NULL,
  `skill_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_offer_user_skill` (`user_id`,`skill_id`),
  KEY `skill_offers_skill_id_014d75df_fk_skills_id` (`skill_id`),
  KEY `offer_active_level_idx` (`is_active`,`level`),
  CONSTRAINT `skill_offers_skill_id_014d75df_fk_skills_id` FOREIGN KEY (`skill_id`) REFERENCES `skills` (`id`),
  CONSTRAINT `skill_offers_user_id_cc7cef3c_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `skills` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `name` varchar(100) NOT NULL,
  `category` varchar(60) NOT NULL,
  `program_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `name` (`name`),
  KEY `skills_program_id_f4f74302_fk_programs_id` (`program_id`),
  KEY `skill_category_name_idx` (`category`,`name`),
  CONSTRAINT `skills_program_id_f4f74302_fk_programs_id` FOREIGN KEY (`program_id`) REFERENCES `programs` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `streaks` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `current_count` int unsigned NOT NULL,
  `longest_count` int unsigned NOT NULL,
  `last_activity_date` date DEFAULT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `user_id` (`user_id`),
  CONSTRAINT `streaks_user_id_43997718_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`),
  CONSTRAINT `streaks_chk_1` CHECK ((`current_count` >= 0)),
  CONSTRAINT `streaks_chk_2` CHECK ((`longest_count` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `swap_requests` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `message` longtext NOT NULL,
  `status` varchar(10) NOT NULL,
  `created_at` datetime(6) NOT NULL,
  `offered_offer_id` bigint NOT NULL,
  `receiver_id` bigint NOT NULL,
  `requested_offer_id` bigint NOT NULL,
  `requester_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  KEY `swap_requests_offered_offer_id_b4e8f934_fk_skill_offers_id` (`offered_offer_id`),
  KEY `swap_requests_receiver_id_b1bf6963_fk_users_id` (`receiver_id`),
  KEY `swap_requests_requested_offer_id_ac3a5af9_fk_skill_offers_id` (`requested_offer_id`),
  KEY `swap_requests_requester_id_3d3238a0_fk_users_id` (`requester_id`),
  KEY `swapreq_status_created_idx` (`status`,`created_at`),
  CONSTRAINT `swap_requests_offered_offer_id_b4e8f934_fk_skill_offers_id` FOREIGN KEY (`offered_offer_id`) REFERENCES `skill_offers` (`id`),
  CONSTRAINT `swap_requests_receiver_id_b1bf6963_fk_users_id` FOREIGN KEY (`receiver_id`) REFERENCES `users` (`id`),
  CONSTRAINT `swap_requests_requested_offer_id_ac3a5af9_fk_skill_offers_id` FOREIGN KEY (`requested_offer_id`) REFERENCES `skill_offers` (`id`),
  CONSTRAINT `swap_requests_requester_id_3d3238a0_fk_users_id` FOREIGN KEY (`requester_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `user_achievements` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `earned_at` datetime(6) NOT NULL,
  `achievement_id` bigint NOT NULL,
  `user_id` bigint NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uniq_user_achievement` (`user_id`,`achievement_id`),
  KEY `user_achievements_achievement_id_ecab25b8_fk_achievements_id` (`achievement_id`),
  CONSTRAINT `user_achievements_achievement_id_ecab25b8_fk_achievements_id` FOREIGN KEY (`achievement_id`) REFERENCES `achievements` (`id`),
  CONSTRAINT `user_achievements_user_id_339ff42b_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `users` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `password` varchar(128) NOT NULL,
  `last_login` datetime(6) DEFAULT NULL,
  `is_superuser` tinyint(1) NOT NULL,
  `username` varchar(150) NOT NULL,
  `first_name` varchar(150) NOT NULL,
  `last_name` varchar(150) NOT NULL,
  `is_staff` tinyint(1) NOT NULL,
  `is_active` tinyint(1) NOT NULL,
  `date_joined` datetime(6) NOT NULL,
  `email` varchar(254) NOT NULL,
  `student_id` varchar(7) DEFAULT NULL,
  `role` varchar(12) NOT NULL,
  `year_level` smallint unsigned DEFAULT NULL,
  `bio` longtext NOT NULL,
  `program_id` bigint DEFAULT NULL,
  `recommendations_generated_at` datetime(6) DEFAULT NULL,
  `availability` json NOT NULL DEFAULT (_utf8mb4'{}'),
  `headline` varchar(120) NOT NULL,
  `location` varchar(120) NOT NULL,
  `skills_offered` json NOT NULL DEFAULT (_utf8mb4'[]'),
  `skills_wanted` json NOT NULL DEFAULT (_utf8mb4'[]'),
  `socials` json NOT NULL DEFAULT (_utf8mb4'{}'),
  `timezone` varchar(64) NOT NULL,
  `staff_id` varchar(20) DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `username` (`username`),
  UNIQUE KEY `email` (`email`),
  UNIQUE KEY `student_id` (`student_id`),
  UNIQUE KEY `staff_id` (`staff_id`),
  KEY `user_role_active_idx` (`role`,`is_active`),
  KEY `user_joined_idx` (`date_joined`),
  KEY `users_program_id_8c4c69b1_fk_programs_id` (`program_id`),
  CONSTRAINT `users_program_id_8c4c69b1_fk_programs_id` FOREIGN KEY (`program_id`) REFERENCES `programs` (`id`),
  CONSTRAINT `user_role_identity_id_consistent` CHECK ((((`role` = _utf8mb4'STUDENT') and (`staff_id` is null) and (`student_id` is not null)) or ((`role` in (_utf8mb4'INSTRUCTOR',_utf8mb4'ADMIN')) and (`staff_id` is not null) and (`student_id` is null)))),
  CONSTRAINT `users_chk_1` CHECK ((`year_level` >= 0))
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `users_groups` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `group_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_groups_user_id_group_id_fc7788e8_uniq` (`user_id`,`group_id`),
  KEY `users_groups_group_id_2f3517aa_fk_auth_group_id` (`group_id`),
  CONSTRAINT `users_groups_group_id_2f3517aa_fk_auth_group_id` FOREIGN KEY (`group_id`) REFERENCES `auth_group` (`id`),
  CONSTRAINT `users_groups_user_id_f500bee5_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;

CREATE TABLE IF NOT EXISTS `users_user_permissions` (
  `id` bigint NOT NULL AUTO_INCREMENT,
  `user_id` bigint NOT NULL,
  `permission_id` int NOT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_user_permissions_user_id_permission_id_3b86cbdf_uniq` (`user_id`,`permission_id`),
  KEY `users_user_permissio_permission_id_6d08dcd2_fk_auth_perm` (`permission_id`),
  CONSTRAINT `users_user_permissio_permission_id_6d08dcd2_fk_auth_perm` FOREIGN KEY (`permission_id`) REFERENCES `auth_permission` (`id`),
  CONSTRAINT `users_user_permissions_user_id_92473840_fk_users_id` FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci;



-- Demo passwords are unusable (`!`); these rows are for database/query examples only.

INSERT INTO `programs` (`id`,`code`,`name`,`is_active`) VALUES (1,'BSIT','Information Technology',1),(2,'BIT-COMPUTER','Computer Studies',1);

INSERT INTO `users` (`id`,`password`,`last_login`,`is_superuser`,`username`,`first_name`,`last_name`,`is_staff`,`is_active`,`date_joined`,`email`,`student_id`,`role`,`year_level`,`bio`,`program_id`,`recommendations_generated_at`,`availability`,`headline`,`location`,`skills_offered`,`skills_wanted`,`socials`,`timezone`,`staff_id`) VALUES (1,'!',NULL,0,'demo_student','Demo','Student',0,1,'2026-12-01 09:00:00','demo.student@example.test','3240001','STUDENT',2,'Synthetic SQL sample.',1,NULL,'{}','','','[]','[]','{}','',NULL),(2,'!',NULL,0,'demo_instructor','Demo','Instructor',0,1,'2026-12-01 09:00:00','demo.instructor@example.test',NULL,'INSTRUCTOR',NULL,'Synthetic SQL sample.',1,NULL,'{}','','','[]','[]','{}','','STAFF-DEMO-001');

INSERT INTO `skills` (`id`,`name`,`category`,`program_id`) VALUES (1,'Python Programming','Programming',1),(2,'Public Speaking','Communication',2);

INSERT INTO `skill_offers` (`id`,`description`,`level`,`availability`,`embedding`,`is_active`,`skill_id`,`user_id`) VALUES (1,'Beginner Python tutoring sample.','INTERMEDIATE','Weekends',NULL,1,1,1),(2,'Public speaking practice sample.','BEGINNER','Weekdays',NULL,1,2,2);

INSERT INTO `skill_needs` (`id`,`description`,`embedding`,`skill_id`,`user_id`) VALUES (1,'Wants to practice public speaking.',NULL,2,1);

INSERT INTO `swap_requests` (`id`,`message`,`status`,`created_at`,`offered_offer_id`,`receiver_id`,`requested_offer_id`,`requester_id`) VALUES (1,'Synthetic example exchange.','ACCEPTED','2026-12-01 10:00:00',1,2,2,1);

INSERT INTO `sessions` (`id`,`direction`,`scheduled_at`,`duration_mins`,`location`,`status`,`swap_request_id`) VALUES (1,'REQUESTER_TEACHES','2026-12-10 10:00:00',60,'Online','DONE',1),(2,'RECEIVER_TEACHES','2026-12-20 10:00:00',60,'Online','SCHEDULED',1);

INSERT INTO `reviews` (`id`,`rating`,`comment`,`created_at`,`reviewee_id`,`reviewer_id`,`session_id`) VALUES (1,5,'Synthetic sample review.','2026-12-10 11:00:00',2,1,1);

INSERT INTO `recommendations` (`id`,`similarity_score`,`generated_at`,`user_id`,`skill_offer_id`) VALUES (1,0.82,'2026-12-01 10:00:00',1,2);

INSERT INTO `achievements` (`id`,`code`,`name`,`description`,`criteria`,`threshold`) VALUES (1,'first-swap','First Swap','Complete one two-way swap.','SESSIONS_COMPLETED',1);

INSERT INTO `streaks` (`id`,`current_count`,`longest_count`,`last_activity_date`,`user_id`) VALUES (1,1,1,'2026-12-10',1);

INSERT INTO `ai_request_logs` (`id`,`feature`,`outcome`,`model`,`prompt_tokens`,`completion_tokens`,`latency_ms`,`error`,`created_at`,`user_id`) VALUES (1,'description_draft','mock','',NULL,NULL,0,'','2026-12-01 10:00:00',1);



-- Migration history records are framework metadata; transient auth and audit tables remain empty.

INSERT INTO `django_migrations` (`app`,`name`,`applied`) VALUES

('admin','0001_initial','2026-12-09 07:30:19.772996'),
('admin','0002_logentry_remove_auto_add','2026-12-09 07:30:19.807293'),
('admin','0003_logentry_add_action_flag_choices','2026-12-09 07:30:19.843942'),
('ai','0001_initial','2026-12-09 11:39:03.188201'),
('ai','0002_alter_airequestlog_outcome','2026-12-09 12:56:15.432068'),
('auth','0001_initial','2026-12-09 07:30:14.505956'),
('auth','0002_alter_permission_name_max_length','2026-12-09 07:30:14.690761'),
('auth','0003_alter_user_email_max_length','2026-12-09 07:30:14.707596'),
('auth','0004_alter_user_username_opts','2026-12-09 07:30:14.727548'),
('auth','0005_alter_user_last_login_null','2026-12-09 07:30:14.747382'),
('auth','0006_require_contenttypes_0002','2026-12-09 07:30:14.761246'),
('auth','0007_alter_validators_add_error_messages','2026-12-09 07:30:14.785367'),
('auth','0008_alter_user_username_max_length','2026-12-09 07:30:14.808972'),
('auth','0009_alter_user_last_name_max_length','2026-12-09 07:30:14.833933'),
('auth','0010_alter_group_name_max_length','2026-12-09 07:30:14.881027'),
('auth','0011_update_proxy_permissions','2026-12-09 07:30:14.896917'),
('auth','0012_alter_user_first_name_max_length','2026-12-09 07:30:14.915571'),
('authtoken','0001_initial','2026-12-09 07:30:21.099701'),
('authtoken','0002_auto_20160226_1747','2026-12-09 07:30:21.318780'),
('authtoken','0003_tokenproxy','2026-12-09 07:30:21.327103'),
('authtoken','0004_alter_tokenproxy_options','2026-12-09 07:30:21.430096'),
('contenttypes','0001_initial','2026-12-09 07:30:13.282329'),
('contenttypes','0002_remove_content_type_name','2026-12-09 07:30:13.678628'),
('core','0001_initial','2026-12-09 07:30:19.432589'),
('core','0002_alter_achievement_threshold_alter_review_comment_and_more','2026-12-09 07:30:24.177637'),
('core','0003_program_is_active_and_catalog','2026-12-11 07:59:40.251754'),
('core','0004_user_recommendations_generated_at','2026-12-12 09:22:50.727076'),
('core','0005_user_availability_user_headline_user_location_and_more','2026-12-12 10:10:49.580612'),
('core','0006_admin_query_indexes','2026-12-12 16:32:33.583656'),
('core','0006_recommendation_uploaded_by_swaprequest_review_note_and_more','2026-12-14 14:28:01.773175'),
('core','0007_remove_recommendation_uploaded_by_and_more','2026-12-14 14:28:07.944679'),
('core','0007_staff_account_ids','2026-12-12 16:32:35.364844'),
('core','0008_passwordresettoken','2026-12-14 14:28:08.431617'),
('core','0009_user_role_identity_fields','2026-12-14 14:50:33.848043'),
('sessions','0001_initial','2026-12-09 07:30:24.394018');

SET FOREIGN_KEY_CHECKS = 1;
