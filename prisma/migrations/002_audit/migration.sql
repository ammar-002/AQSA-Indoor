ALTER TABLE Audit ADD COLUMN changes JSON NULL;
CREATE INDEX Booking_end_idx ON Booking (end);
CREATE INDEX Booking_deadline_idx ON Booking (status, deadline);