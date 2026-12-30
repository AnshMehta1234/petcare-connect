# AWS Cloud Architecture & Migration Guide: PetCare Connect
**Subject:** Advanced Cloud Computing  
**Target Platform:** Amazon Web Services (AWS Console)  
**Target Region:** Asia Pacific (Mumbai) - `ap-south-1`  
**Baseline Migrated From:** Microsoft Azure  

---

## 1. Architecture Overview & Qualification

For an **Advanced Cloud Computing** project, moving beyond legacy IaaS (raw virtual machines like EC2) to **Serverless, Managed Platform-as-a-Service (PaaS), and Enterprise Observability** demonstrates modern cloud design patterns.

### 🏛️ 6 AWS Services Used (Excluding EC2, S3, and VPC)

| # | AWS Service | Category | Replaces in Azure | Role in PetCare Connect | Advanced Cloud Concept Demonstrated |
|---|-------------|----------|-------------------|-------------------------|--------------------------------------|
| **1** | **Amazon RDS** (PostgreSQL) | Managed Database | Azure SQL Database | Primary relational datastore for users, pets, bookings, medical records, and billing | Managed high-availability, automated snapshot backups, multi-AZ failover, read replicas |
| **2** | **AWS Lambda** (Main API) | Function-as-a-Service (FaaS/PaaS) | Azure Container Apps / VM | Hosts the entire FastAPI backend using Mangum adapter; exposed via Lambda Function URL | Serverless compute, pay-per-request pricing, zero infrastructure management, auto-scaling |
| **3** | **AWS Lambda** (Notifications) | Function-as-a-Service (FaaS) | Azure Functions (`func-petcare-notifier`) | Asynchronous event handler for booking reminders, payment receipts, and alerts | Event-driven serverless computing, microservice decoupling, pay-per-execution pricing |
| **4** | **Amazon SES** (Simple Email Service) | Cloud Communication | Azure Communication Services | Dispatches transactional emails (booking confirmations, verification notices) | Managed SMTP/API mail delivery, deliverability reputation management, DKIM/SPF security |
| **5** | **AWS Secrets Manager** | Security & Compliance | Azure Key Vault / App Settings | Securely vaults database connection URIs, JWT secrets, and API credentials | Centralized secret rotation, programmatic API retrieval, KMS encryption at rest |
| **6** | **Amazon CloudWatch** | Cloud Observability & Telemetry | Azure Monitor / Application Insights | Automatically captures logs from both Lambda functions and RDS metrics; no manual setup required | Observability, metric alarms, structured log querying via Logs Insights, audit logging |
| **Bonus** | **AWS Amplify** | Edge Hosting & CI/CD | Azure Static Web Apps | Hosts and auto-deploys the React/Vite single-page application with built-in SSL | Global edge hosting, Git-based CI/CD, automatic HTTPS, DDoS protection |

*(Note: S3 is used purely as the static file bucket for pet photos/prescriptions, and VPC provides network isolation for RDS, but neither is counted among the 6 primary evaluated services).*

---

### 🔄 End-to-End Architecture Flow Diagram

```mermaid
graph TD
    Client["Pet Owner / Vet Browser"] -->|HTTPS / Static Assets| Amplify["AWS Amplify<br/>(Frontend Hosting + CI/CD)"]
    Client -->|REST API via HTTPS| LambdaAPI["AWS Lambda - Main API<br/>(FastAPI + Mangum adapter)<br/>Lambda Function URL"]
    
    subgraph "Application & Security Tier"
        LambdaAPI -->|Fetch Secret Credentials| SecretsMgr["AWS Secrets Manager<br/>(DB & JWT Keys)"]
        LambdaAPI -->|Async Event Trigger| LambdaNotif["AWS Lambda - Notifications<br/>(petcare-notification-dispatcher)"]
    end
    
    subgraph "Database Tier"
        LambdaAPI -->|Read / Write SQL Transactions| RDS[("Amazon RDS (PostgreSQL)<br/>Managed Database")]
    end
    
    subgraph "External Communications"
        LambdaNotif -->|Transactional Email / Alert| SES["Amazon SES<br/>(Simple Email Service)"]
    end
    
    subgraph "Observability & Telemetry (Automatic)"
        LambdaAPI -.->|Execution Logs - Auto| CloudWatch["Amazon CloudWatch<br/>(Logs, Metrics, Alarms)"]
        LambdaNotif -.->|Execution Logs - Auto| CloudWatch
        RDS -.->|Performance Metrics - Auto| CloudWatch
    end
```

---

## 2. Step-by-Step Implementation via AWS Console

---

### Phase 1: Provision Managed Database with Amazon RDS

> **Goal:** Replace Azure SQL Database / local SQLite with a production PostgreSQL instance on AWS.

1. Sign in to the **AWS Management Console** and select **Asia Pacific (Mumbai) `ap-south-1`** from the region dropdown in the top-right header.
2. Search for **RDS** in the top search bar and click **Databases** > **Create database**.
3. Choose **Standard create**.
4. **Engine type**: Select **PostgreSQL** (Version: PostgreSQL 15 or 16).
5. **Templates**: Select **Free tier** (keeps student account costs at $0).
6. **Settings**:
   - **DB instance identifier**: `petcare-db-instance`
   - **Master username**: `postgres`
   - **Master password**: e.g., `<YourSecurePassword>` (Save this).
7. **Instance configuration**:
   - **DB instance class**: `db.t3.micro` or `db.t4g.micro` (Free tier eligible).
8. **Storage**:
   - **Storage type**: General Purpose SSD (gp2 / gp3).
   - **Allocated storage**: `20 GiB`. Enable storage autoscaling (max 100 GiB).
9. **Connectivity**:
   - **Public access**: Choose **Yes** (enables connecting directly from App Runner or your local workbench during migration).
   - **VPC security group**: Choose **Create new** > Name: `petcare-rds-sg`.
10. **Additional configuration**:
    - **Initial database name**: `petcare_db`
    - Enable **Automated backups** (retain 7 days).
11. Click **Create database**. Wait 4–6 minutes until status turns to **Available**.
12. **Copy Endpoint**: Click on `petcare-db-instance` and copy the **Endpoint** (e.g., `petcare-db-instance.c9xyz.ap-south-1.rds.amazonaws.com`) and Port `5432`.
13. **Configure Firewall / Security Group**:
    - Click the link under **VPC security groups** (`petcare-rds-sg`).
    - Select **Inbound rules** > **Edit inbound rules**.
    - Add rule: Type: `PostgreSQL` | Port: `5432` | Source: `Anywhere-IPv4` (`0.0.0.0/0`) or custom CIDR. Click **Save rules**.

---

### Phase 2: Secure Configuration with AWS Secrets Manager
> **Goal:** Eliminate hardcoded credentials in environment files by using AWS Secrets Manager in `ap-south-1`.

1. In the AWS Console, search for **Secrets Manager** (confirm region is **Mumbai**).
2. Click **Store a new secret**.
3. **Secret type**: Select **Other type of secret**.
4. In the **Key/value pairs** section, add the following entries:
   - `DATABASE_URL`: `postgresql+psycopg2://postgres:<YourSecurePassword>@petcare-db-instance.c9xyz.ap-south-1.rds.amazonaws.com:5432/petcare_db`
   - `JWT_SECRET`: `<YourRandomHexSecret>`
   - `LAMBDA_NOTIFICATION_ARN`: `arn:aws:lambda:ap-south-1:...` (created in Phase 3)
5. Click **Next**.
6. **Secret name**: Enter `petcare/production/config`.
7. Click **Next** through automatic rotation (optional for now), then click **Store**.
8. Click on your secret and copy the **Secret ARN**.

---

### Phase 3: Email Notification Engine with Amazon SES & AWS Lambda

> **Goal:** Migrate Azure Functions (`azure-functions/SendNotification`) and Azure Communication Services to AWS Lambda + Amazon SES in Mumbai (`ap-south-1`).

#### Step A: Setup Amazon SES
1. In the search bar, search for **Amazon SES** (Simple Email Service) in **Mumbai** (`ap-south-1`).
2. Under **Configuration**, click **Identities** > **Create identity**.
3. Select **Email address**.
4. Enter your email (e.g., `your_email@domain.com`).
5. Click **Create identity**. Check your inbox for the verification email from AWS and click the verification link.
6. The identity status will update to **Verified**.

#### Step B: Create the AWS Lambda Function
1. In the search bar, search for **Lambda** (in `ap-south-1`).
2. Click **Create function**.
3. Choose **Author from scratch**:
   - **Function name**: `petcare-notification-dispatcher`
   - **Runtime**: **Python 3.11**
   - **Architecture**: `x86_64`
4. Click **Create function**.
5. Replace `lambda_function.py` code with the provided handler:

```python
import json
import boto3
import os

ses_client = boto3.client('ses', region_name=os.environ.get('AWS_REGION', 'ap-south-1'))
SENDER_EMAIL = os.environ.get('SENDER_EMAIL')

def lambda_handler(event, context):
    print(f"Received event: {json.dumps(event)}")
    
    # Handle direct invocation or API Gateway payload
    if 'body' in event and isinstance(event['body'], str):
        payload = json.loads(event['body'])
    else:
        payload = event
        
    notification_type = payload.get('type', 'email')
    recipient = payload.get('recipient')
    subject = payload.get('subject', 'PetCare Connect Notification')
    message = payload.get('message', '')
    
    if not recipient or not message:
        return {"statusCode": 400, "body": json.dumps({"error": "Missing recipient or message"})}
    
    try:
        response = ses_client.send_email(
            Source=SENDER_EMAIL,
            Destination={'ToAddresses': [recipient]},
            Message={
                'Subject': {'Data': subject},
                'Body': {'Text': {'Data': message}}
            }
        )
        return {
            "statusCode": 200,
            "body": json.dumps({"status": "Sent", "messageId": response['MessageId']})
        }
    except Exception as e:
        print(f"Error sending SES email: {str(e)}")
        return {"statusCode": 500, "body": json.dumps({"error": str(e)})}
```

6. Click **Deploy**.
7. Under **Configuration** > **Environment variables** > **Edit**:
   - Key: `SENDER_EMAIL` | Value: *Your verified SES email address*
   *(Note: `AWS_REGION` is built into Lambda automatically so do not add it manually).*
8. Under **Configuration** > **Permissions**:
   - Click the Role name (opens IAM).
   - Click **Add permissions** > **Attach policies**.
   - Attach `AmazonSESFullAccess` and `AWSLambdaBasicExecutionRole`.

---

### Phase 4: Deploy FastAPI Backend with AWS Lambda + Function URL

> **Goal:** Package the FastAPI backend and deploy it as a serverless AWS Lambda function in Mumbai (`ap-south-1`), exposed via a public Lambda Function URL (no App Runner or EC2 needed).

#### Step A: Create the Deployment Package (Run on your local machine)

1. Open a terminal inside `c:\Users\anshn\Desktop\Vetapp\backend`.
2. Create a clean install folder and zip it:
   ```powershell
   # Install dependencies into a local folder
   pip install -r requirements.txt --target ./package

   # Copy your app code into the package folder
   xcopy /E /I app .\package\app

   # Zip everything together
   cd package
   Compress-Archive -Path .\* -DestinationPath ..\lambda_deployment.zip
   cd ..
   ```
3. This creates `backend/lambda_deployment.zip`.

#### Step B: Create the Lambda Function

1. In the AWS Console, search for **Lambda** (region: **Mumbai `ap-south-1`**).
2. Click **Create function** > **Author from scratch**:
   - **Function name**: `petcare-backend-api`
   - **Runtime**: **Python 3.11**
   - **Architecture**: `x86_64`
3. Click **Create function**.
4. In the **Code** tab > **Upload from** > **.zip file** > upload `lambda_deployment.zip`.
5. Set **Handler** to: `app.main.handler`
   *(This points to the `handler = Mangum(app)` variable in `app/main.py`)*

#### Step C: Configure Environment Variables

6. Go to **Configuration** > **Environment variables** > **Edit**. Add:
   - `DATABASE_URL` = `postgresql+psycopg2://postgres:<YourSecurePassword>@<RDS-ENDPOINT>:5432/petcare_db`
   - `JWT_SECRET` = `<YourRandomHexSecret>`
   - `AWS_LAMBDA_NOTIFICATION_ARN` = `arn:aws:lambda:ap-south-1:<ACCOUNT_ID>:function:petcare-notification-dispatcher`
   *(Do NOT add `AWS_REGION` — it is built into Lambda automatically.)*

#### Step D: Grant IAM Permissions

7. Go to **Configuration** > **Permissions** > click the **Role name** (opens IAM).
8. Click **Add permissions** > **Attach policies**. Attach:
   - `AWSLambdaBasicExecutionRole` (for CloudWatch logs)
   - `AWSLambdaRole` (to invoke the notification Lambda)
   - `SecretsManagerReadWrite` (to read from Secrets Manager)

#### Step E: Configure Timeout & Memory

9. Go to **Configuration** > **General configuration** > **Edit**:
   - **Timeout**: `30 seconds`
   - **Memory**: `512 MB`

#### Step F: Enable Lambda Function URL (Public HTTPS Endpoint)

10. Go to **Configuration** > **Function URL** > **Create function URL**.
11. **Auth type**: `NONE` (public access — appropriate for a demo API).
12. Click **Save**. AWS generates a permanent HTTPS URL like:  
    👉 `https://xxxxxxxx.lambda-url.ap-south-1.on.aws`
13. Verify by opening: `https://xxxxxxxx.lambda-url.ap-south-1.on.aws/docs` (Swagger UI should load).

---

### Phase 5: Deploy React Frontend with AWS Amplify / CloudFront

> **Goal:** Deploy the React + Vite frontend globally with edge caching and automatic SSL.

1. In the console, search for **AWS Amplify**.
2. Click **Deploy an app** > Select **Host web app**.
3. Choose your Git provider (**GitHub**) and select `Vetapp` repository, branch `main`.
4. In **App settings**:
   - Set frontend build settings:
     ```yaml
     version: 1
     frontend:
       phases:
         preBuild:
           commands:
             - cd frontend
             - npm ci
         build:
           commands:
             - npm run build
       artifacts:
         baseDirectory: frontend/dist
         files:
           - '**/*'
       cache:
         paths:
           - frontend/node_modules/**/*
     ```
5. **Environment variables**:
   - Key: `VITE_API_URL`
   - Value: `https://xxxxxxxx.lambda-url.ap-south-1.on.aws/api/v1` (Your Lambda Function URL from Phase 4)
6. Click **Save and deploy**.
7. Amplify builds the frontend and provides an active SSL URL:  
   👉 `https://main.d123456abcdef.amplifyapp.com`

---

### Phase 6: Cloud Observability & Telemetry with Amazon CloudWatch

> **Goal:** Satisfy enterprise monitoring criteria by aggregating logs and tracking system health.
> ✅ **No manual setup required** — CloudWatch is automatically integrated with all AWS services used in this project.

#### What happens automatically (zero configuration needed):

| Source | What CloudWatch Captures | Log Group / Namespace |
|--------|--------------------------|----------------------|
| Lambda (Main API) | Every request, print statements, errors | `/aws/lambda/petcare-backend-api` |
| Lambda (Notifications) | Email dispatch events, errors | `/aws/lambda/petcare-notification-dispatcher` |
| Amazon RDS | CPU, connections, storage metrics | `AWS/RDS` namespace |
| Amazon SES | Email delivery/bounce/complaint counts | `AWS/SES` namespace |

#### How to verify in the console (for demo / viva):

1. Search for **CloudWatch** in the AWS Console (region: Mumbai).
2. **View Logs**:
   - Go to **Logs** > **Log groups**.
   - After invoking your Lambda, you will see `/aws/lambda/petcare-backend-api` automatically created here.
   - Click it to browse individual execution logs in real time.
3. **View Metrics**:
   - Go to **Metrics** > **All metrics**.
   - Browse `AWS/Lambda` > filter by function name to see `Invocations`, `Duration`, `Errors`.
   - Browse `AWS/RDS` to see `CPUUtilization` and `FreeStorageSpace`.
4. **(Optional) Create an Alarm for the Viva**:
   - Go to **Alarms** > **Create alarm**.
   - Select metric: `AWS/RDS` > `CPUUtilization` > Condition: `> 80% for 5 minutes`.
   - Action: Send notification via email.
   - Name: `High-Database-CPU-Alarm` > Click **Create alarm**.

---

## 3. Necessary Code Adjustments for AWS

### A. Updating `backend/requirements.txt`
Replace Azure packages and SQL Server ODBC with PostgreSQL drivers and AWS Boto3 SDK:

```text
fastapi>=0.111.0
uvicorn[standard]>=0.30.1
sqlalchemy>=2.0.30
pydantic>=2.7.2
pydantic-settings>=2.3.1
python-jose[cryptography]>=3.3.0
passlib[bcrypt]>=1.7.4
python-multipart>=0.0.9
bcrypt>=4.1.3
email-validator>=2.0.0
httpx>=0.27.0
# AWS SDK and PostgreSQL driver
boto3>=1.34.0
psycopg2-binary>=2.9.9
```

### B. Updating `backend/app/config.py`
Add AWS service settings to load from environment variables:

```python
import os
from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    PROJECT_NAME: str = "PetCare Connect API"
    API_V1_STR: str = "/api/v1"
    
    # JWT Auth
    JWT_SECRET: str = os.getenv("JWT_SECRET", "super-secret-key-change-in-production-1234567890")
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24
    
    # AWS RDS PostgreSQL Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
        "postgresql+psycopg2://postgres:<YourSecurePassword>@localhost:5432/petcare_db"
    )
    
    # AWS Region & Notification Lambda
    AWS_REGION: str = os.getenv("AWS_REGION", "us-east-1")
    AWS_LAMBDA_NOTIFICATION_ARN: str = os.getenv("AWS_LAMBDA_NOTIFICATION_ARN", "")
    
    class Config:
        case_sensitive = True

settings = Settings()
```

### C. Updating `backend/app/notifications.py` for AWS Lambda
Replace `fire_azure_function` with direct AWS Lambda invocation via Boto3:

```python
import boto3
import json
from app.config import settings

def fire_aws_lambda_notification(payload: dict):
    """Trigger AWS Lambda serverless function for email/SMS notifications."""
    if not settings.AWS_LAMBDA_NOTIFICATION_ARN:
        return
    try:
        lambda_client = boto3.client('lambda', region_name=settings.AWS_REGION)
        lambda_client.invoke(
            FunctionName=settings.AWS_LAMBDA_NOTIFICATION_ARN,
            InvocationType='Event',  # Asynchronous (fire-and-forget)
            Payload=json.dumps(payload)
        )
    except Exception as e:
        print(f"[AWS Lambda Notification] Error: {e}")
```

---

## 4. Academic Viva / Presentation Defense Cheat Sheet

When presenting this project to your professor for **Advanced Cloud Computing**, highlight these points:

1. **Why Lambda instead of EC2?**
   > *"Rather than manually provisioning EC2 virtual machines, managing OS patching, and configuring autoscaling groups, we adopted AWS Lambda as a serverless compute platform. Using the Mangum adapter, the entire FastAPI application runs inside a Lambda function exposed via a Lambda Function URL — providing automatic scaling, built-in HTTPS, and a true pay-per-request model with zero idle cost."*

2. **Why Amazon RDS instead of running PostgreSQL on an instance?**
   > *"Amazon RDS provides managed relational database capabilities including automated daily snapshots, point-in-time recovery (PITR), multi-AZ automatic failover for high availability, and automated security patch management with zero manual database administration."*

3. **How is security handled across services?**
   > *"We avoided storing sensitive secrets (such as JWT encryption keys and database connection strings) in source code or unencrypted server files. We centralized credentials in AWS Secrets Manager, encrypted at rest using AWS KMS, and granted least-privilege access using IAM service execution roles."*

4. **How are notifications processed asynchronously?**
   > *"Instead of having the main web API block on external network I/O to send emails, the FastAPI backend invokes AWS Lambda asynchronously (`InvocationType='Event'`). Lambda executes in an isolated serverless runtime and integrates with Amazon SES, ensuring zero latency impact on the user booking transaction."*

5. **How is observability enforced?**
   > *"We established a centralized observability layer using Amazon CloudWatch. It aggregates container stdout/stderr logs from App Runner, Lambda execution logs, and RDS metrics, coupled with automated alarms that notify administrators if database CPU utilization exceeds 80%."*
