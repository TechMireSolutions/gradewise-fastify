-- Legacy resource uploads are retired. Remove remaining resources; their
-- assessment links and resource_chunks rows cascade with the delete.
DELETE FROM "resources";
