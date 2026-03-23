// mpay database schema reference — used by LLM to generate correct SQL
export const MPAY_SCHEMA = `
-- DATABASE: payapp_mpay_demo (MS SQL Server)

-- Table 1: ws_config
-- Stores base-level web service configuration (one row per API provider)
CREATE TABLE [dbo].[ws_config](
    [id]       [bigint] IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [base_url] [varchar](255) NULL,   -- e.g. https://api.provider.com
    [type]     [varchar](255) NULL     -- e.g. REST, SOAP
);

-- Table 2: ws_endpoint_config
-- Stores endpoint-level configuration for each API operation
-- Linked to ws_config via config_id (FK)
CREATE TABLE [dbo].[ws_endpoint_config](
    [id]                        [bigint] IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [data_template]             [varchar](4000) NULL,  -- JSON/XML body template with placeholders like {amount}, {account}
    [endpoint_template]         [varchar](255)  NULL,  -- URL path e.g. /api/v1/payment
    [fields]                    [varchar](max)  NULL,  -- comma-separated field names expected in request
    [guaranteed]                [bit]           NULL,  -- 1 = guaranteed delivery, 0 = best effort
    [request_format]            [varchar](255)  NULL,  -- JSON or XML
    [request_headers]           [varchar](4000) NULL,  -- JSON string of headers e.g. {"Content-Type":"application/json","Authorization":"Bearer {token}"}
    [response_code_path]        [varchar](255)  NULL,  -- JSONPath/XPath to response code e.g. $.responseCode
    [response_format]           [varchar](255)  NULL,  -- JSON or XML
    [response_include_paths]    [varchar](255)  NULL,  -- paths to include from response
    [reversal_type]             [varchar](255)  NULL,  -- AUTO, MANUAL, NONE
    [type]                      [varchar](255)  NULL,  -- BILL_INQUIRY, BILL_PAYMENT, FUND_TRANSFER, etc.
    [variable_fields]           [varchar](500)  NULL,  -- fields that vary per request
    [config_id]                 [bigint]        NOT NULL, -- FK to ws_config.id
    [token_configuration_id]    [bigint]        NULL,  -- FK for token config if auth needed
    [token_request_id]          [bigint]        NULL,  -- FK for token request if auth needed
    [is_encode]                 [bit]           NULL,  -- whether to base64 encode
    [response_description_path] [varchar](255)  NULL,  -- JSONPath/XPath to response message
    [response_code]             [varchar](255)  NULL,  -- expected success code value e.g. "00"
    [connection_timeout]        [int]           NULL,  -- connection timeout in ms
    [method]                    [varchar](255)  NULL,  -- HTTP method: GET, POST, PUT
    [read_timeout]              [int]           NULL   -- read timeout in ms
);

-- Table 3: ws_req_param_details
-- Maps transaction types to request parameters and queue configuration
CREATE TABLE [dbo].[ws_req_param_details](
    [id]            [bigint] IDENTITY(1,1) NOT NULL PRIMARY KEY,
    [from_ip]       [varchar](255) NULL,  -- source IP filter (or NULL for any)
    [host_id]       [int]          NULL,  -- host identifier in the system
    [queue_in]      [varchar](255) NULL,  -- inbound queue name
    [queue_type]    [varchar](255) NULL,  -- queue technology e.g. KAFKA, RABBIT
    [enclosing_tag] [varchar](255) NULL,  -- XML root tag if XML format
    [req_params]    [varchar](max) NULL,  -- JSON mapping of param name -> source field
    [tran_id]       [int]          NULL,  -- transaction type ID
    [tran_type]     [varchar](255) NULL,  -- e.g. BILL_INQUIRY, BILL_PAYMENT
    [reversal_api]  [varchar](255) NULL,  -- reversal endpoint if applicable
    [response_type] [varchar](255) NULL   -- JSON or XML
);

-- RELATIONSHIPS:
-- ws_endpoint_config.config_id -> ws_config.id (many endpoints per config)
-- ws_req_param_details links via tran_type to ws_endpoint_config.type conceptually

-- TYPICAL FLOW:
-- 1. Insert into ws_config with base_url and type for the API provider
-- 2. Insert into ws_endpoint_config for each operation (inquiry, payment, etc.) linking to ws_config
-- 3. Insert into ws_req_param_details for transaction routing and parameter mapping
`;

// Example data to help LLM understand the pattern
export const EXAMPLE_DATA = `
-- EXAMPLE: A bill payment API integration

-- Step 1: ws_config
INSERT INTO ws_config (base_url, type) VALUES ('https://api.billpay.com/v2', 'REST');
-- Assume this gets id = 5

-- Step 2: ws_endpoint_config for bill inquiry
INSERT INTO ws_endpoint_config 
  (data_template, endpoint_template, fields, guaranteed, request_format, request_headers,
   response_code_path, response_format, response_include_paths, reversal_type, type,
   variable_fields, config_id, token_configuration_id, token_request_id, is_encode,
   response_description_path, response_code, connection_timeout, method, read_timeout)
VALUES
  ('{"consumer_number":"{consumerNumber}","company_code":"{companyCode}"}',
   '/bill/inquiry',
   'consumerNumber,companyCode',
   0,
   'JSON',
   '{"Content-Type":"application/json","X-API-Key":"{apiKey}"}',
   '$.code',
   'JSON',
   '$.data',
   'NONE',
   'BILL_INQUIRY',
   'consumerNumber,companyCode',
   5, NULL, NULL, 0,
   '$.message',
   '00',
   30000,
   'POST',
   60000);

-- Step 3: ws_endpoint_config for bill payment
INSERT INTO ws_endpoint_config 
  (data_template, endpoint_template, fields, guaranteed, request_format, request_headers,
   response_code_path, response_format, response_include_paths, reversal_type, type,
   variable_fields, config_id, token_configuration_id, token_request_id, is_encode,
   response_description_path, response_code, connection_timeout, method, read_timeout)
VALUES
  ('{"consumer_number":"{consumerNumber}","amount":"{amount}","tran_auth_id":"{tranAuthId}"}',
   '/bill/payment',
   'consumerNumber,amount,tranAuthId',
   1,
   'JSON',
   '{"Content-Type":"application/json","X-API-Key":"{apiKey}"}',
   '$.code',
   'JSON',
   '$.data',
   'AUTO',
   'BILL_PAYMENT',
   'consumerNumber,amount,tranAuthId',
   5, NULL, NULL, 0,
   '$.message',
   '00',
   30000,
   'POST',
   60000);

-- Step 4: ws_req_param_details for routing
INSERT INTO ws_req_param_details
  (from_ip, host_id, queue_in, queue_type, enclosing_tag, req_params, tran_id, tran_type, reversal_api, response_type)
VALUES
  (NULL, 101, 'bill-pay-queue', 'KAFKA', NULL,
   '{"consumerNumber":"CONSUMER_NO","companyCode":"COMPANY_CODE","amount":"AMOUNT","tranAuthId":"TRAN_AUTH_ID"}',
   5001, 'BILL_INQUIRY', NULL, 'JSON');

INSERT INTO ws_req_param_details
  (from_ip, host_id, queue_in, queue_type, enclosing_tag, req_params, tran_id, tran_type, reversal_api, response_type)
VALUES
  (NULL, 101, 'bill-pay-queue', 'KAFKA', NULL,
   '{"consumerNumber":"CONSUMER_NO","amount":"AMOUNT","tranAuthId":"TRAN_AUTH_ID"}',
   5002, 'BILL_PAYMENT', '/bill/reversal', 'JSON');
`;
