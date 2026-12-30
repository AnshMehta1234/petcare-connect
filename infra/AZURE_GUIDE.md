# Azure Deployment & Integration Guide: PetCare Connect

This guide outlines how to deploy the PetCare Connect FastAPI backend and React frontend to Microsoft Azure, and how to connect the platform to **Azure SQL Database**.

---

## 1. Setting Up Azure SQL Database

### Step A: Create an Azure SQL Database
1. Sign in to the [Azure Portal](https://portal.azure.com/).
2. Click **Create a resource** and select **SQL Database**.
3. Configure the following parameters:
   - **Resource Group**: Create new or use existing (e.g., `VetBookingRG`)
   - **Database name**: `db-petcare`
   - **Server**: Create a new server (e.g., `sqlserver-petcare.database.windows.net`)
   - **Authentication method**: Choose **Use SQL authentication** or **Microsoft Entra authentication**.
   - **Login / Password**: Set administrative credentials (e.g., `dbadmin` / `YourSecurePassword123!`)
   - **Compute + storage**: Select **Serverless** (General Purpose) or **Basic** ($5/month) to keep costs minimal during testing.

### Step B: Configure Firewall Rules
1. Navigate to your SQL Server resource in the Azure portal.
2. Under **Security**, click **Firewalls and virtual networks**.
3. Toggle **Allow Azure services and resources to access this server** to **Yes** (required for Azure App Service backend access).
4. Add your client local IP address to allow connecting from your local dev environment.
5. Click **Save**.

---

## 2. Configuring Backend Connection Strings

The FastAPI backend uses SQLAlchemy to interact with databases. To switch from local SQLite to Azure SQL, you simply need to configure the `DATABASE_URL` environment variable.

### Connection String Format
For Python `pyodbc` driver, set the environment variable:

```bash
DATABASE_URL=mssql+pyodbc://<YourUsername>:<YourSecurePassword>@<YourSqlServer>.database.windows.net:1433/db-petcare?driver=ODBC+Driver+17+for+SQL+Server
```

> [!NOTE]
> The backend `Dockerfile` has been pre-configured to install the official Microsoft `msodbcsql17` drivers. When deploying to Azure Virtual Machine via Docker Compose, these drivers are natively available inside the container.

---

## 3. Deploying to Azure Virtual Machine (Ubuntu)

Instead of using multiple managed services, you can host both the frontend and backend on a single **Azure Virtual Machine** using **Docker Compose**.

### Step A: Create an Azure Virtual Machine
1. Sign in to the [Azure Portal](https://portal.azure.com/).
2. Click **Create a resource** and select **Virtual Machine**.
3. Configure the following parameters:
   - **Resource Group**: Select your resource group (e.g., `VetBookingRG`)
   - **Virtual machine name**: `vm-petcare`
   - **Region**: Choose your closest region (e.g., Central India)
   - **Availability options**: No infrastructure redundancy required
   - **Security type**: Standard
   - **Image**: `Ubuntu Server 22.04 LTS - x64 Gen2` (or similar Ubuntu image)
   - **Size**: Select a budget-friendly size (e.g., `Standard_B1s` or `Standard_B2s` to stay within your $100 budget)
   - **Administrator account**: Select **SSH public key** (recommended) or **Password** (e.g., set username to `azureuser`)
   - **Inbound port rules**: Allow selected ports and select **SSH (22)**.

### Step B: Configure Firewall (Inbound Port Rules)
To make your application accessible to the public, you need to open the ports for your frontend and backend:
1. Navigate to your created Virtual Machine resource.
2. Under **Settings**, click on **Networking** (or **Network settings**).
3. Click **Add inbound port rule** and add the following two rules:
   * **Rule 1 (React Frontend)**:
     - **Destination port ranges**: `5173`
     - **Protocol**: `TCP`
     - **Action**: `Allow`
     - **Priority**: `1010`
     - **Name**: `Port_5173_Frontend`
   * **Rule 2 (FastAPI Backend)**:
     - **Destination port ranges**: `8000`
     - **Protocol**: `TCP`
     - **Action**: `Allow`
     - **Priority**: `1020`
     - **Name**: `Port_8000_Backend`

### Step C: Install Docker and Docker Compose on the VM
1. Connect to your VM using SSH:
   ```bash
   ssh azureuser@<Your-VM-Public-IP>
   ```
2. Update the system package manager:
   ```bash
   sudo apt-get update && sudo apt-get upgrade -y
   ```
3. Install Docker and Docker Compose:
   ```bash
   sudo apt-get install -y docker.io docker-compose
   ```
4. Verify the installations:
   ```bash
   docker --version
   docker-compose --version
   ```

### Step D: Deploy & Run the Application
1. Clone the git repository onto your VM:
   ```bash
   git clone <your-repository-url> Vetapp
   cd Vetapp
   ```
2. Update your `docker-compose.yml` to specify the production settings or environment variables. You can edit the file using `nano docker-compose.yml` and replace the environment values under the `backend` service:
   ```yaml
   environment:
     - DATABASE_URL=mssql+pyodbc://<YourUsername>:<YourSecurePassword>@<YourSqlServer>.database.windows.net:1433/db-petcare?driver=ODBC+Driver+17+for+SQL+Server
     - JWT_SECRET=YourProductionOnlySecretKeyStringHere
   ```
3. Start the application:
   ```bash
   sudo docker-compose up --build -d
   ```
   *Note: On launch, the backend container will automatically connect to your Azure SQL Database, generate the database schema, and seed the demo credentials (like the admin and vet profiles).*

4. Access your application in the browser at:
   - Frontend: `http://<Your-VM-Public-IP>:5173`
   - Backend APIs / Swagger docs: `http://<Your-VM-Public-IP>:8000/docs`


---

## 4. Azure Blob Storage Integration (For Pet Photos & Medical Documents)

### Step A: Create the Storage Account
1. Sign in to the [Azure Portal](https://portal.azure.com/).
2. In the top search bar, search for **Storage accounts** and select it.
3. Click the **+ Create** button in the top left.
4. On the **Basics** tab, configure:
   - **Subscription**: Select your active Azure subscription.
   - **Resource Group**: Select your existing group (e.g., `VetBookingRG`).
   - **Storage account name**: Enter a globally unique name (e.g., `storpetcareconnect`). Must be 3-24 characters, lowercase letters, and numbers only.
   - **Region**: Choose the same region as your virtual machine (e.g., East US).
   - **Performance**: Select **Standard** (recommended for most scenarios).
   - **Redundancy**: Select **Locally-redundant storage (LRS)** (the most cost-effective tier).
5. Click the **Review + create** button at the bottom, then click **Create**. Wait for deployment to finish (usually 1-2 minutes).

### Step B: Create Storage Containers & Set Public Access
1. Once deployment completes, click **Go to resource**.
2. In the left-hand navigation sidebar, scroll down to the **Data storage** section and click **Containers**.
3. Click the **+ Container** button at the top:
   - **Name**: `pet-photos`
   - **Anonymous access level**: Drop down and select **Blob (anonymous read access for blobs only)**. 
     *(This is required so the React frontend can directly display pet photos using their URLs).*
   - Click **Create**.
4. Click the **+ Container** button again:
   - **Name**: `medical-records`
   - **Anonymous access level**: Drop down and select **Blob (anonymous read access for blobs only)**.
   - Click **Create**.

### Step C: Retrieve the Access Key Connection String
1. In the storage account's left-hand navigation menu, scroll down to **Security + networking** and click **Access keys**.
2. Find the **key1** section.
3. Click **Show** next to the **Connection string** field, and copy the entire string to your clipboard.
   *(It will look like: `DefaultEndpointsProtocol=https;AccountName=storpetcareconnect;AccountKey=...;EndpointSuffix=core.windows.net`)*
4. Keep this connection string safe. Paste this into the `AZURE_STORAGE_CONNECTION_STRING` variable in your backend environment configuration:
   ```env
   AZURE_STORAGE_CONNECTION_STRING="DefaultEndpointsProtocol=https;AccountName=<YourStorageAccount>;AccountKey=<YourStorageAccountKey>;EndpointSuffix=core.windows.net"
   ```

---

## 5. Azure Communication Services (For Email & SMS Notifications)

### Step A: Create the Communication Services Resource
1. In the Azure Portal top search bar, search for **Communication Services** and select it.
2. Click **+ Create**.
3. Configure the resource parameters:
   - **Subscription**: Select your subscription.
   - **Resource Group**: Select your resource group (e.g., `VetBookingRG`).
   - **Resource name**: Enter a name (e.g., `acs-petcare`).
   - **Data location**: Choose your geographic region (e.g., United States or Europe).
4. Click **Review + create**, then click **Create**.

### Step B: Provision a Free Email Subdomain
1. In the Azure Portal search bar, search for **Email Communication Services** and select it.
2. Click **+ Create**.
3. Set the subscription, resource group, and a resource name (e.g., `email-petcare`). Click **Review + create** then **Create**.
4. Navigate to your new Email Communication Services resource.
5. In the left navigation menu under **Settings**, click **Provision Domains**.
6. Click **+ Add domain** at the top.
7. Select **Azure subdomain** (this is instantly active and free, avoiding DNS registration overhead).
8. Enter a prefix for your subdomain (e.g., `petcarealerts`), then click **Add**.
9. Wait for the domain provisioning status to transition to **Success**.
10. Click on your newly provisioned domain to open its settings. Note the **Sender Username** (typically `donotreply`). 
11. Copy the full email address displayed under **MailFrom addresses** (e.g., `DoNotReply@<your-subdomain>.azurecomm.net`). This is your **SENDER_EMAIL_ADDRESS**.

### Step C: Connect the Email Service to Communication Services
1. Go back to your main Communication Services resource (`acs-petcare`).
2. In the left navigation menu under **Email**, click **Domains**.
3. Click the **Connect domain** button at the top.
4. Select your **Subscription**, your **Resource group**, the **Email Service** (`email-petcare`), and the provisioned subdomain.
5. Click **Connect**. The email notification link is now active.

### Step D: Retrieve Communication Connection Keys
1. In the left menu of the main Communication Service resource (`acs-petcare`), scroll to **Settings** and click **Keys**.
2. Copy the primary **Connection string** value. This is your **COMMUNICATION_SERVICES_CONNECTION_STRING**:
   ```env
   COMMUNICATION_SERVICES_CONNECTION_STRING="endpoint=https://<YourResource>.communication.azure.com/;accesskey=<YourAccessKey>"
   ```
3. *(Optional for SMS)*: If you want to support SMS alerts, navigate to **Phone numbers** under settings on the left, click **Get a number**, select an SMS-enabled toll-free number, and note it down as your **SENDER_PHONE_NUMBER**.

---

## 6. Deploying Azure Functions (For Background Notifications)

The background notification logic runs serverless on **Azure Functions**, triggered by HTTP requests from our main backend VM.

### Step A: Create the Function App on Azure
1. In the Azure Portal search bar, search for **Function App** and select it.
2. Click **+ Create** and choose **Consumption** (Serverless) hosting.
3. Configure the basics:
   - **Subscription / Resource Group**: Select your existing values.
   - **Function App name**: Choose a unique name (e.g., `func-petcare-notifier`).
   - **Runtime stack**: Select **Python**.
   - **Version**: Select **3.11** (or **3.10**).
   - **Region**: Choose the same region as your resources (e.g., East US).
   - **Operating System**: Select **Linux**.
4. Click **Review + create**, then click **Create**.

### Step B: Configure Function Environment Settings
1. Go to the newly created Function App.
2. In the left navigation menu under **Settings**, click **Configuration** (or **Environment variables**).
3. Under **Application settings**, click **+ New application setting** to add the following three key-value pairs:
   * **Setting 1**:
     - Name: `COMMUNICATION_SERVICES_CONNECTION_STRING`
     - Value: `endpoint=https://<YourResource>.communication.azure.com/;accesskey=<YourAccessKey>`
   * **Setting 2**:
     - Name: `SENDER_EMAIL_ADDRESS`
     - Value: `DoNotReply@<your-subdomain>.azurecomm.net`
   * **Setting 3** (Optional):
     - Name: `SENDER_PHONE_NUMBER`
     - Value: *Paste the phone number from Section 5, Step D.*
4. Click **Save** at the top of the Configuration panel and confirm your changes.

### Step C: Deploy Function Code from VS Code
1. Open VS Code and open the `azure-functions` directory in your workspace.
2. Verify you have the **Azure Functions** and **Azure Account** extensions installed in VS Code.
3. Click the **Azure** icon in the VS Code sidebar activity menu.
4. Click **Sign in to Azure...** and log in with your portal credentials.
5. In the VS Code Azure sidebar pane, find the **Workspace** section, hover over it, and click the blue **Deploy...** (up arrow) icon.
6. Select **Deploy to Function App...** from the dropdown menu.
7. Select your subscription, and then select the Function App you created (`func-petcare-notifier`).
8. VS Code will ask if you want to deploy; click **Deploy**. Wait for the output terminal to display "Deployment successful".
9. Go to the Azure Portal -> Function App -> **Functions** -> Click **SendNotification** -> Click **Get Function Url**. Copy the URL.
10. Update your VM's `docker-compose.yml` or backend `.env` variables:
    ```bash
    AZURE_FUNCTION_BASE_URL=https://func-petcare-notifier.azurewebsites.net/api
    ```
