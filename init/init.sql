CREATE DATABASE payapp_mpay_demo;
GO

USE payapp_mpay_demo;
GO

SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[ws_config](
	[id] [bigint] IDENTITY(1,1) NOT NULL,
	[base_url] [varchar](255) NULL,
	[type] [varchar](255) NULL,
PRIMARY KEY CLUSTERED 
(
	[id] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY]



/****** Object:  Table [dbo].[ws_endpoint_config]    Script Date: 3/19/2026 3:50:35 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[ws_endpoint_config](
	[id] [bigint] IDENTITY(1,1) NOT NULL,
	[data_template] [varchar](4000) NULL,
	[endpoint_template] [varchar](255) NULL,
	[fields] [varchar](max) NULL,
	[guaranteed] [bit] NULL,
	[request_format] [varchar](255) NULL,
	[request_headers] [varchar](4000) NULL,
	[response_code_path] [varchar](255) NULL,
	[response_format] [varchar](255) NULL,
	[response_include_paths] [varchar](255) NULL,
	[reversal_type] [varchar](255) NULL,
	[type] [varchar](255) NULL,
	[variable_fields] [varchar](500) NULL,
	[config_id] [bigint] NOT NULL,
	[token_configuration_id] [bigint] NULL,
	[token_request_id] [bigint] NULL,
	[is_encode] [bit] NULL,
	[response_description_path] [varchar](255) NULL,
	[response_code] [varchar](255) NULL,
	[connection_timeout] [int] NULL,
	[method] [varchar](255) NULL,
	[read_timeout] [int] NULL,
PRIMARY KEY CLUSTERED 
(
	[id] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY]




/****** Object:  Table [dbo].[ws_req_param_details]    Script Date: 3/19/2026 3:50:35 PM ******/
SET ANSI_NULLS ON
GO
SET QUOTED_IDENTIFIER ON
GO
CREATE TABLE [dbo].[ws_req_param_details](
	[id] [bigint] IDENTITY(1,1) NOT NULL,
	[from_ip] [varchar](255) NULL,
	[host_id] [int] NULL,
	[queue_in] [varchar](255) NULL,
	[queue_type] [varchar](255) NULL,
	[enclosing_tag] [varchar](255) NULL,
	[req_params] [varchar](max) NULL,
	[tran_id] [int] NULL,
	[tran_type] [varchar](255) NULL,
	[reversal_api] [varchar](255) NULL,
	[response_type] [varchar](255) NULL,
PRIMARY KEY CLUSTERED 
(
	[id] ASC
)WITH (PAD_INDEX = OFF, STATISTICS_NORECOMPUTE = OFF, IGNORE_DUP_KEY = OFF, ALLOW_ROW_LOCKS = ON, ALLOW_PAGE_LOCKS = ON, OPTIMIZE_FOR_SEQUENTIAL_KEY = OFF) ON [PRIMARY]
) ON [PRIMARY] TEXTIMAGE_ON [PRIMARY]







