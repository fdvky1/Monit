-- Lets the scheduler find down monitors every minute without scanning all of them.
CREATE INDEX idx_monitors_down ON monitors (status) WHERE status = 0;
