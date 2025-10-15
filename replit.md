# CodeGen Platform

## Overview
A Flask-based web platform that generates full-stack applications from natural language prompts using AI. The platform integrates with Gemini and Amazon Bedrock LLM providers, featuring a Monaco code editor, file tree navigation, and a dark IDE-style interface.

## Project Architecture

### Backend (Flask)
- **app.py**: Main Flask application with API endpoints
- **models.py**: SQLAlchemy database models (Project, File)
- **database.py**: Database initialization and session management
- **llm_service.py**: LLM provider abstraction layer (Gemini/Bedrock)

### Frontend
- **templates/index.html**: Single-page application layout
- **static/css/style.css**: Dark theme styling (#0F172A, #1E293B, #3B82F6)
- **static/js/app.js**: Monaco editor integration and UI logic

### Database
- SQLite database: `codegen.db`
- Tables: `projects`, `files`

## Features Implemented

1. **Project Management**: Create, list, view, and delete projects
2. **LLM Provider Selection**: Choose between Gemini (integrated) or Amazon Bedrock (manual API key)
3. **Code Generation**: Convert natural language prompts to full-stack code
4. **Code Refinement**: Iteratively improve generated code with additional prompts
5. **Monaco Editor**: Syntax-highlighted code editing with multi-file support
6. **File Tree Navigation**: Browse and open generated project files
7. **Generation Logs**: Real-time activity feed with timestamps
8. **ZIP Download**: Export generated projects as downloadable archives
9. **Dark Theme UI**: Developer-focused interface with JetBrains Mono font

## API Endpoints

- `GET /`: Main application interface
- `GET /api/projects`: List all projects
- `POST /api/projects`: Create new project
- `GET /api/projects/<id>`: Get project details with files
- `DELETE /api/projects/<id>`: Delete project
- `POST /api/generate`: Generate code from prompt
- `POST /api/refine`: Refine existing code
- `GET /api/projects/<id>/download`: Download project as ZIP
- `PUT /api/files/<id>`: Update file content

## LLM Provider Configuration

### Gemini (Integrated)
- Models: `gemini-2.5-flash`, `gemini-2.5-pro`
- API Key: Set via `GEMINI_API_KEY` environment variable
- Fully integrated via Replit Gemini blueprint

### Amazon Bedrock (Manual)
- Models: `anthropic.claude-3-5-sonnet-20241022-v2:0`, `anthropic.claude-3-5-haiku-20241022-v1:0`
- Requires: `AWS_ACCESS_KEY_ID`, `AWS_SECRET_ACCESS_KEY`, `AWS_REGION` environment variables
- Provider can be selected per-project with per-request override

## User Workflow

1. **Create Project**: Click "New Project" and enter project details
2. **Generate Code**: Enter prompt describing the application, select LLM provider/model, click "Generate"
3. **View Files**: Browse generated files in file tree, open in Monaco editor
4. **Edit Code**: Make manual edits in Monaco editor (auto-saves)
5. **Refine**: Enter refinement prompt and click "Refine" to improve code
6. **Download**: Export project as ZIP file
7. **Manage**: View all projects in sidebar, switch between them

## Tech Stack

- **Backend**: Python 3.11, Flask, SQLAlchemy, SQLite
- **LLM**: Google Gemini, Amazon Bedrock (boto3)
- **Frontend**: Monaco Editor, Vanilla JavaScript
- **UI**: Custom CSS with dark theme, Inter/JetBrains Mono fonts

## Development Notes

- Server runs on port 5000 (Flask development server)
- Database migrations not implemented (using SQLAlchemy create_all)
- Code execution/preview not implemented for security reasons
- WebSocket real-time updates not implemented (future enhancement)

## Recent Changes
- 2025-10-15: Initial implementation with Gemini integration and Monaco editor
- Fixed file preservation bug: LLM now returns ALL files during refinement (not just modified ones)
- Made UI compact and responsive like modern IDEs with proper scrollbars
- Reduced panel widths (220px/300px) and padding for more screen real estate
- Added responsive breakpoints for tablets (1400px, 1200px) and mobile (900px)
- Fixed logs panel overflow with proper scrollbars and word wrapping
- Implemented hierarchical tree view for files with folder structure and file type icons
- Added collapsible sidebar with toggle button for more workspace
- Tree view expansion state persists when navigating files (VS Code-like behavior)
- Project structure follows Flask best practices with separation of concerns
- Dark theme UI matching specification (#0F172A background, #3B82F6 accent)

## Environment Variables
- `GEMINI_API_KEY`: Required for Gemini code generation
- `SESSION_SECRET`: Flask session secret (auto-generated if not set)
- `AWS_ACCESS_KEY_ID`: Optional for Bedrock support
- `AWS_SECRET_ACCESS_KEY`: Optional for Bedrock support
- `AWS_REGION`: Optional, defaults to us-east-1
