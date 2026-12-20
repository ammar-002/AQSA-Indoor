-- CreateTable
CREATE TABLE `Ground` (
    `id` INTEGER NOT NULL,
    `settings` JSON NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Staff` (
    `id` VARCHAR(191) NOT NULL,
    `login` VARCHAR(191) NOT NULL,
    `password` VARCHAR(191) NOT NULL,
    `owner` BOOLEAN NOT NULL DEFAULT false,
    `active` BOOLEAN NOT NULL DEFAULT true,
    `version` INTEGER NOT NULL DEFAULT 1,

    UNIQUE INDEX `Staff_login_key`(`login`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Booking` (
    `id` VARCHAR(191) NOT NULL,
    `ref` VARCHAR(191) NOT NULL,
    `digest` VARCHAR(191) NULL,
    `name` VARCHAR(191) NOT NULL,
    `phone` VARCHAR(191) NOT NULL,
    `lang` VARCHAR(191) NOT NULL,
    `status` VARCHAR(191) NOT NULL,
    `start` DATETIME(3) NOT NULL,
    `end` DATETIME(3) NOT NULL,
    `deadline` DATETIME(3) NOT NULL,
    `updated` DATETIME(3) NOT NULL,
    `lines` JSON NOT NULL,
    `total` INTEGER NOT NULL,
    `advance` INTEGER NOT NULL,
    `policy` JSON NOT NULL,
    `source` VARCHAR(191) NOT NULL,
    `reason` VARCHAR(191) NOT NULL DEFAULT '',
    `series` VARCHAR(191) NULL,
    `month` VARCHAR(191) NOT NULL,

    UNIQUE INDEX `Booking_ref_key`(`ref`),
    UNIQUE INDEX `Booking_digest_key`(`digest`),
    INDEX `Booking_start_end_idx`(`start`, `end`),
    INDEX `Booking_status_start_idx`(`status`, `start`),
    INDEX `Booking_phone_idx`(`phone`),
    INDEX `Booking_name_idx`(`name`),
    INDEX `Booking_series_month_idx`(`series`, `month`),
    UNIQUE INDEX `Booking_series_start_key`(`series`, `start`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Proof` (
    `id` VARCHAR(191) NOT NULL,
    `bookingId` VARCHAR(191) NOT NULL,
    `created` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `state` VARCHAR(191) NOT NULL DEFAULT 'review',
    `reviewer` VARCHAR(191) NULL,
    `reason` VARCHAR(191) NULL,

    INDEX `Proof_bookingId_created_idx`(`bookingId`, `created`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Series` (
    `id` VARCHAR(191) NOT NULL,
    `schedule` JSON NOT NULL,
    `monthly` BOOLEAN NOT NULL,

    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Receipt` (
    `id` VARCHAR(191) NOT NULL,
    `received` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
    `method` VARCHAR(191) NOT NULL,
    `amount` INTEGER NOT NULL,
    `reversal` VARCHAR(191) NULL,

    UNIQUE INDEX `Receipt_reversal_key`(`reversal`),
    INDEX `Receipt_received_method_idx`(`received`, `method`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Allocation` (
    `receiptId` VARCHAR(191) NOT NULL,
    `bookingId` VARCHAR(191) NOT NULL,
    `amount` INTEGER NOT NULL,

    INDEX `Allocation_bookingId_idx`(`bookingId`),
    PRIMARY KEY (`receiptId`, `bookingId`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Audit` (
    `key` VARCHAR(191) NOT NULL,
    `actor` VARCHAR(191) NOT NULL,
    `action` VARCHAR(191) NOT NULL,
    `fingerprint` VARCHAR(191) NOT NULL,
    `target` VARCHAR(191) NOT NULL,
    `created` DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),

    INDEX `Audit_actor_created_idx`(`actor`, `created`),
    PRIMARY KEY (`key`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- CreateTable
CREATE TABLE `Throttle` (
    `id` VARCHAR(191) NOT NULL,
    `hits` INTEGER NOT NULL,
    `expires` DATETIME(3) NOT NULL,

    INDEX `Throttle_expires_idx`(`expires`),
    PRIMARY KEY (`id`)
) DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;

-- AddForeignKey
ALTER TABLE `Proof` ADD CONSTRAINT `Proof_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `Booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Allocation` ADD CONSTRAINT `Allocation_receiptId_fkey` FOREIGN KEY (`receiptId`) REFERENCES `Receipt`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE `Allocation` ADD CONSTRAINT `Allocation_bookingId_fkey` FOREIGN KEY (`bookingId`) REFERENCES `Booking`(`id`) ON DELETE RESTRICT ON UPDATE CASCADE;
INSERT INTO Ground (id, settings) VALUES (1, JSON_OBJECT());
