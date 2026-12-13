-- Sunset ERP - Phase 0 reference schema (PostgreSQL)
-- Generated from the SQLAlchemy models so it always matches the application.
-- The application generates UUID primary keys in Python as 36-character strings
-- and stores naive UTC timestamps; no PostgreSQL-specific SQL is used at runtime.

CREATE TABLE approval_workflows (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	document_type VARCHAR(60) NOT NULL, 
	description VARCHAR(255), 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	created_by VARCHAR(36), 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_approval_workflows PRIMARY KEY (id), 
	CONSTRAINT uq_approval_workflows_document_type UNIQUE (document_type)
);


CREATE TABLE branches (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(150) NOT NULL, 
	code VARCHAR(30) NOT NULL, 
	address VARCHAR(255), 
	phone VARCHAR(20), 
	email VARCHAR(150), 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	created_by VARCHAR(36), 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_branches PRIMARY KEY (id), 
	CONSTRAINT uq_branches_code UNIQUE (code)
);


CREATE TABLE departments (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	code VARCHAR(30) NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	created_by VARCHAR(36), 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_departments PRIMARY KEY (id), 
	CONSTRAINT uq_departments_name UNIQUE (name), 
	CONSTRAINT uq_departments_code UNIQUE (code)
);


CREATE TABLE document_sequences (
	id VARCHAR(36) NOT NULL, 
	key VARCHAR(60) NOT NULL, 
	prefix VARCHAR(20) NOT NULL, 
	padding INTEGER NOT NULL, 
	next_number INTEGER NOT NULL, 
	reset_period VARCHAR(20) NOT NULL, 
	last_period VARCHAR(20), 
	description VARCHAR(150), 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_document_sequences PRIMARY KEY (id), 
	CONSTRAINT uq_document_sequences_key UNIQUE (key)
);


CREATE TABLE financial_years (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(60) NOT NULL, 
	start_date DATE NOT NULL, 
	end_date DATE NOT NULL, 
	is_current BOOLEAN NOT NULL, 
	is_closed BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_financial_years PRIMARY KEY (id), 
	CONSTRAINT uq_financial_years_name UNIQUE (name)
);


CREATE TABLE integration_credentials (
	id VARCHAR(36) NOT NULL, 
	provider VARCHAR(40) NOT NULL, 
	key_name VARCHAR(80) NOT NULL, 
	encrypted_value TEXT NOT NULL, 
	masked_hint VARCHAR(80) NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_integration_credentials PRIMARY KEY (id), 
	CONSTRAINT uq_integration_provider_key UNIQUE (provider, key_name)
);


CREATE TABLE modules (
	id VARCHAR(36) NOT NULL, 
	code VARCHAR(40) NOT NULL, 
	name VARCHAR(80) NOT NULL, 
	description VARCHAR(255), 
	is_enabled BOOLEAN NOT NULL, 
	sort_order INTEGER NOT NULL, 
	CONSTRAINT pk_modules PRIMARY KEY (id), 
	CONSTRAINT uq_modules_code UNIQUE (code)
);


CREATE TABLE permission_groups (
	id VARCHAR(36) NOT NULL, 
	code VARCHAR(60) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	module VARCHAR(60) NOT NULL, 
	sort_order INTEGER NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	created_by VARCHAR(36), 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_permission_groups PRIMARY KEY (id), 
	CONSTRAINT uq_permission_groups_code UNIQUE (code)
);


CREATE TABLE print_templates (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	document_type VARCHAR(60) NOT NULL, 
	header TEXT, 
	footer TEXT, 
	terms TEXT, 
	signature VARCHAR(150), 
	is_default BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_print_templates PRIMARY KEY (id)
);


CREATE TABLE roles (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(80) NOT NULL, 
	slug VARCHAR(80) NOT NULL, 
	description VARCHAR(255), 
	is_system BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	created_by VARCHAR(36), 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_roles PRIMARY KEY (id), 
	CONSTRAINT uq_roles_name UNIQUE (name), 
	CONSTRAINT uq_roles_slug UNIQUE (slug)
);


CREATE TABLE settings (
	id VARCHAR(36) NOT NULL, 
	key VARCHAR(100) NOT NULL, 
	value JSON, 
	group_name VARCHAR(60) NOT NULL, 
	description VARCHAR(255), 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_settings PRIMARY KEY (id), 
	CONSTRAINT uq_settings_key UNIQUE (key)
);


CREATE TABLE sms_templates (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	trigger_key VARCHAR(60) NOT NULL, 
	body TEXT NOT NULL, 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_sms_templates PRIMARY KEY (id)
);


CREATE TABLE designations (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(120) NOT NULL, 
	code VARCHAR(30) NOT NULL, 
	department_id VARCHAR(36), 
	is_active BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	created_by VARCHAR(36), 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_designations PRIMARY KEY (id), 
	CONSTRAINT uq_designations_name UNIQUE (name), 
	CONSTRAINT uq_designations_code UNIQUE (code), 
	CONSTRAINT fk_designations_department_id_departments FOREIGN KEY(department_id) REFERENCES departments (id) ON DELETE SET NULL
);


CREATE TABLE message_logs (
	id VARCHAR(36) NOT NULL, 
	channel VARCHAR(20) NOT NULL, 
	template_id VARCHAR(36), 
	recipient VARCHAR(150) NOT NULL, 
	body TEXT NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	sent_at TIMESTAMP WITHOUT TIME ZONE, 
	CONSTRAINT pk_message_logs PRIMARY KEY (id), 
	CONSTRAINT fk_message_logs_template_id_sms_templates FOREIGN KEY(template_id) REFERENCES sms_templates (id) ON DELETE SET NULL
);


CREATE TABLE role_permissions (
	id VARCHAR(36) NOT NULL, 
	role_id VARCHAR(36) NOT NULL, 
	permission_group_id VARCHAR(36) NOT NULL, 
	view_all BOOLEAN NOT NULL, 
	view BOOLEAN NOT NULL, 
	edit BOOLEAN NOT NULL, 
	delete BOOLEAN NOT NULL, 
	CONSTRAINT pk_role_permissions PRIMARY KEY (id), 
	CONSTRAINT uq_role_permission_group UNIQUE (role_id, permission_group_id), 
	CONSTRAINT fk_role_permissions_role_id_roles FOREIGN KEY(role_id) REFERENCES roles (id) ON DELETE CASCADE, 
	CONSTRAINT fk_role_permissions_permission_group_id_permission_groups FOREIGN KEY(permission_group_id) REFERENCES permission_groups (id) ON DELETE CASCADE
);


CREATE TABLE employees (
	id VARCHAR(36) NOT NULL, 
	employee_code VARCHAR(30) NOT NULL, 
	full_name VARCHAR(150) NOT NULL, 
	department_id VARCHAR(36), 
	designation_id VARCHAR(36), 
	branch_id VARCHAR(36), 
	phone VARCHAR(20), 
	email VARCHAR(150), 
	joining_date DATE, 
	date_of_birth DATE, 
	gender VARCHAR(20), 
	address TEXT, 
	basic_salary NUMERIC(14, 2) NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	created_by VARCHAR(36), 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_employees PRIMARY KEY (id), 
	CONSTRAINT uq_employees_employee_code UNIQUE (employee_code), 
	CONSTRAINT fk_employees_department_id_departments FOREIGN KEY(department_id) REFERENCES departments (id) ON DELETE SET NULL, 
	CONSTRAINT fk_employees_designation_id_designations FOREIGN KEY(designation_id) REFERENCES designations (id) ON DELETE SET NULL, 
	CONSTRAINT fk_employees_branch_id_branches FOREIGN KEY(branch_id) REFERENCES branches (id) ON DELETE SET NULL
);


CREATE TABLE users (
	id VARCHAR(36) NOT NULL, 
	name VARCHAR(150) NOT NULL, 
	email VARCHAR(150) NOT NULL, 
	password_hash VARCHAR(255) NOT NULL, 
	role_id VARCHAR(36) NOT NULL, 
	branch_id VARCHAR(36), 
	employee_id VARCHAR(36), 
	status VARCHAR(20) NOT NULL, 
	last_login_at TIMESTAMP WITHOUT TIME ZONE, 
	failed_login_attempts INTEGER NOT NULL, 
	locked_until TIMESTAMP WITHOUT TIME ZONE, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	updated_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	created_by VARCHAR(36), 
	updated_by VARCHAR(36), 
	CONSTRAINT pk_users PRIMARY KEY (id), 
	CONSTRAINT uq_users_email UNIQUE (email), 
	CONSTRAINT fk_users_role_id_roles FOREIGN KEY(role_id) REFERENCES roles (id) ON DELETE RESTRICT, 
	CONSTRAINT fk_users_branch_id_branches FOREIGN KEY(branch_id) REFERENCES branches (id) ON DELETE SET NULL, 
	CONSTRAINT uq_users_employee_id UNIQUE (employee_id), 
	CONSTRAINT fk_users_employee_id_employees FOREIGN KEY(employee_id) REFERENCES employees (id) ON DELETE SET NULL
);


CREATE TABLE approval_requests (
	id VARCHAR(36) NOT NULL, 
	workflow_id VARCHAR(36), 
	document_type VARCHAR(60) NOT NULL, 
	document_id VARCHAR(36) NOT NULL, 
	document_number VARCHAR(60), 
	status VARCHAR(20) NOT NULL, 
	current_layer INTEGER NOT NULL, 
	total_layers INTEGER NOT NULL, 
	submitted_by VARCHAR(36) NOT NULL, 
	submitted_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	completed_at TIMESTAMP WITHOUT TIME ZONE, 
	notes TEXT, 
	CONSTRAINT pk_approval_requests PRIMARY KEY (id), 
	CONSTRAINT fk_approval_requests_workflow_id_approval_workflows FOREIGN KEY(workflow_id) REFERENCES approval_workflows (id) ON DELETE SET NULL, 
	CONSTRAINT fk_approval_requests_submitted_by_users FOREIGN KEY(submitted_by) REFERENCES users (id) ON DELETE RESTRICT
);


CREATE TABLE approval_workflow_steps (
	id VARCHAR(36) NOT NULL, 
	workflow_id VARCHAR(36) NOT NULL, 
	layer INTEGER NOT NULL, 
	name VARCHAR(120), 
	approver_user_id VARCHAR(36), 
	approver_role_id VARCHAR(36), 
	CONSTRAINT pk_approval_workflow_steps PRIMARY KEY (id), 
	CONSTRAINT uq_workflow_step_layer UNIQUE (workflow_id, layer), 
	CONSTRAINT fk_approval_workflow_steps_workflow_id_approval_workflows FOREIGN KEY(workflow_id) REFERENCES approval_workflows (id) ON DELETE CASCADE, 
	CONSTRAINT fk_approval_workflow_steps_approver_user_id_users FOREIGN KEY(approver_user_id) REFERENCES users (id) ON DELETE SET NULL, 
	CONSTRAINT fk_approval_workflow_steps_approver_role_id_roles FOREIGN KEY(approver_role_id) REFERENCES roles (id) ON DELETE SET NULL
);


CREATE TABLE attachments (
	id VARCHAR(36) NOT NULL, 
	entity_type VARCHAR(100) NOT NULL, 
	entity_id VARCHAR(36) NOT NULL, 
	filename VARCHAR(255) NOT NULL, 
	stored_name VARCHAR(255) NOT NULL, 
	mime_type VARCHAR(120) NOT NULL, 
	size_bytes BIGINT NOT NULL, 
	uploaded_by VARCHAR(36), 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_attachments PRIMARY KEY (id), 
	CONSTRAINT uq_attachments_stored_name UNIQUE (stored_name), 
	CONSTRAINT fk_attachments_uploaded_by_users FOREIGN KEY(uploaded_by) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX ix_attachments_entity ON attachments (entity_type, entity_id);

CREATE TABLE audit_logs (
	id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(36), 
	action VARCHAR(30) NOT NULL, 
	entity_type VARCHAR(100) NOT NULL, 
	entity_id VARCHAR(36), 
	old_values JSON, 
	new_values JSON, 
	ip_address VARCHAR(64), 
	user_agent VARCHAR(255), 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_audit_logs PRIMARY KEY (id), 
	CONSTRAINT fk_audit_logs_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE SET NULL
);

CREATE INDEX ix_audit_logs_entity ON audit_logs (entity_type, entity_id);

CREATE TABLE import_jobs (
	id VARCHAR(36) NOT NULL, 
	import_type VARCHAR(60) NOT NULL, 
	filename VARCHAR(255) NOT NULL, 
	status VARCHAR(20) NOT NULL, 
	total_rows INTEGER NOT NULL, 
	success_rows INTEGER NOT NULL, 
	failed_rows INTEGER NOT NULL, 
	created_by VARCHAR(36), 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	completed_at TIMESTAMP WITHOUT TIME ZONE, 
	CONSTRAINT pk_import_jobs PRIMARY KEY (id), 
	CONSTRAINT fk_import_jobs_created_by_users FOREIGN KEY(created_by) REFERENCES users (id) ON DELETE SET NULL
);


CREATE TABLE notifications (
	id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(36) NOT NULL, 
	title VARCHAR(150) NOT NULL, 
	message VARCHAR(500) NOT NULL, 
	notification_type VARCHAR(30) NOT NULL, 
	entity_type VARCHAR(100), 
	entity_id VARCHAR(36), 
	is_read BOOLEAN NOT NULL, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_notifications PRIMARY KEY (id), 
	CONSTRAINT fk_notifications_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE
);


CREATE TABLE password_reset_tokens (
	id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(36) NOT NULL, 
	token_hash VARCHAR(64) NOT NULL, 
	expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	used_at TIMESTAMP WITHOUT TIME ZONE, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_password_reset_tokens PRIMARY KEY (id), 
	CONSTRAINT fk_password_reset_tokens_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	CONSTRAINT uq_password_reset_tokens_token_hash UNIQUE (token_hash)
);


CREATE TABLE refresh_tokens (
	id VARCHAR(36) NOT NULL, 
	user_id VARCHAR(36) NOT NULL, 
	token_hash VARCHAR(64) NOT NULL, 
	expires_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	revoked_at TIMESTAMP WITHOUT TIME ZONE, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	user_agent VARCHAR(255), 
	ip_address VARCHAR(64), 
	CONSTRAINT pk_refresh_tokens PRIMARY KEY (id), 
	CONSTRAINT fk_refresh_tokens_user_id_users FOREIGN KEY(user_id) REFERENCES users (id) ON DELETE CASCADE, 
	CONSTRAINT uq_refresh_tokens_token_hash UNIQUE (token_hash)
);


CREATE TABLE approval_actions (
	id VARCHAR(36) NOT NULL, 
	request_id VARCHAR(36) NOT NULL, 
	layer INTEGER NOT NULL, 
	action VARCHAR(30) NOT NULL, 
	acted_by VARCHAR(36), 
	comment TEXT, 
	created_at TIMESTAMP WITHOUT TIME ZONE NOT NULL, 
	CONSTRAINT pk_approval_actions PRIMARY KEY (id), 
	CONSTRAINT fk_approval_actions_request_id_approval_requests FOREIGN KEY(request_id) REFERENCES approval_requests (id) ON DELETE CASCADE, 
	CONSTRAINT fk_approval_actions_acted_by_users FOREIGN KEY(acted_by) REFERENCES users (id) ON DELETE SET NULL
);


CREATE TABLE import_job_errors (
	id VARCHAR(36) NOT NULL, 
	job_id VARCHAR(36) NOT NULL, 
	row_number INTEGER NOT NULL, 
	error_message VARCHAR(500) NOT NULL, 
	CONSTRAINT pk_import_job_errors PRIMARY KEY (id), 
	CONSTRAINT fk_import_job_errors_job_id_import_jobs FOREIGN KEY(job_id) REFERENCES import_jobs (id) ON DELETE CASCADE
);

