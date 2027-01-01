ALTER TABLE site_memberships ADD COLUMN page_access TEXT
  CHECK (page_access IS NULL OR json_valid(page_access));
