from flask import Flask, render_template, request, jsonify, send_file
from flask_cors import CORS
import os
from dotenv import load_dotenv
import json
from datetime import datetime
import io
import zipfile

from database import init_db, get_db
from llm_service import LLMService
from models import Project, File as ProjectFile

load_dotenv()

app = Flask(__name__)
app.config['SECRET_KEY'] = os.environ.get('SESSION_SECRET', 'dev-secret-key')
CORS(app)

init_db(app)
llm_service = LLMService()

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/api/projects', methods=['GET'])
def list_projects():
    db = get_db()
    projects = db.query(Project).order_by(Project.created_at.desc()).all()
    return jsonify([{
        'id': p.id,
        'name': p.name,
        'description': p.description,
        'llm_provider': p.llm_provider,
        'llm_model': p.llm_model,
        'created_at': p.created_at.isoformat()
    } for p in projects])

@app.route('/api/projects', methods=['POST'])
def create_project():
    data = request.json
    db = get_db()
    
    project = Project(
        name=data['name'],
        description=data.get('description', ''),
        llm_provider=data.get('llm_provider', 'gemini'),
        llm_model=data.get('llm_model', 'gemini-2.5-flash')
    )
    db.add(project)
    db.commit()
    
    return jsonify({
        'id': project.id,
        'name': project.name,
        'description': project.description,
        'llm_provider': project.llm_provider,
        'llm_model': project.llm_model,
        'created_at': project.created_at.isoformat()
    }), 201

@app.route('/api/projects/<int:project_id>', methods=['GET'])
def get_project(project_id):
    db = get_db()
    project = db.query(Project).filter_by(id=project_id).first()
    
    if not project:
        return jsonify({'error': 'Project not found'}), 404
    
    files = db.query(ProjectFile).filter_by(project_id=project_id).all()
    
    return jsonify({
        'id': project.id,
        'name': project.name,
        'description': project.description,
        'llm_provider': project.llm_provider,
        'llm_model': project.llm_model,
        'created_at': project.created_at.isoformat(),
        'files': [{
            'id': f.id,
            'path': f.path,
            'content': f.content,
            'language': f.language
        } for f in files]
    })

@app.route('/api/projects/<int:project_id>', methods=['DELETE'])
def delete_project(project_id):
    db = get_db()
    project = db.query(Project).filter_by(id=project_id).first()
    
    if not project:
        return jsonify({'error': 'Project not found'}), 404
    
    db.query(ProjectFile).filter_by(project_id=project_id).delete()
    db.delete(project)
    db.commit()
    
    return jsonify({'message': 'Project deleted successfully'})

@app.route('/api/generate', methods=['POST'])
def generate_code():
    data = request.json
    prompt = data.get('prompt', '')
    project_id = data.get('project_id')
    provider = data.get('provider', 'gemini')
    model = data.get('model', 'gemini-2.5-flash')
    
    if not prompt:
        return jsonify({'error': 'Prompt is required'}), 400
    
    try:
        result = llm_service.generate_code(prompt, provider, model)
        
        if project_id:
            db = get_db()
            project = db.query(Project).filter_by(id=project_id).first()
            
            if project:
                db.query(ProjectFile).filter_by(project_id=project_id).delete()
                
                for file_data in result['files']:
                    project_file = ProjectFile(
                        project_id=project_id,
                        path=file_data['path'],
                        content=file_data['content'],
                        language=file_data['language']
                    )
                    db.add(project_file)
                
                project.llm_provider = provider
                project.llm_model = model
                db.commit()
        
        return jsonify(result)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/refine', methods=['POST'])
def refine_code():
    data = request.json
    project_id = data.get('project_id')
    refinement_prompt = data.get('prompt', '')
    provider = data.get('provider', 'gemini')
    model = data.get('model', 'gemini-2.5-flash')
    
    if not project_id or not refinement_prompt:
        return jsonify({'error': 'Project ID and prompt are required'}), 400
    
    db = get_db()
    project = db.query(Project).filter_by(id=project_id).first()
    
    if not project:
        return jsonify({'error': 'Project not found'}), 404
    
    files = db.query(ProjectFile).filter_by(project_id=project_id).all()
    current_code = {f.path: f.content for f in files}
    
    try:
        result = llm_service.refine_code(current_code, refinement_prompt, provider, model)
        
        db.query(ProjectFile).filter_by(project_id=project_id).delete()
        
        for file_data in result['files']:
            project_file = ProjectFile(
                project_id=project_id,
                path=file_data['path'],
                content=file_data['content'],
                language=file_data['language']
            )
            db.add(project_file)
        
        db.commit()
        
        return jsonify(result)
    
    except Exception as e:
        return jsonify({'error': str(e)}), 500

@app.route('/api/projects/<int:project_id>/download', methods=['GET'])
def download_project(project_id):
    db = get_db()
    project = db.query(Project).filter_by(id=project_id).first()
    
    if not project:
        return jsonify({'error': 'Project not found'}), 404
    
    files = db.query(ProjectFile).filter_by(project_id=project_id).all()
    
    memory_file = io.BytesIO()
    with zipfile.ZipFile(memory_file, 'w', zipfile.ZIP_DEFLATED) as zf:
        for file in files:
            zf.writestr(file.path, file.content)
    
    memory_file.seek(0)
    
    return send_file(
        memory_file,
        mimetype='application/zip',
        as_attachment=True,
        download_name=f'{project.name}.zip'
    )

@app.route('/api/files/<int:file_id>', methods=['PUT'])
def update_file(file_id):
    data = request.json
    db = get_db()
    
    project_file = db.query(ProjectFile).filter_by(id=file_id).first()
    
    if not project_file:
        return jsonify({'error': 'File not found'}), 404
    
    project_file.content = data.get('content', project_file.content)
    db.commit()
    
    return jsonify({'message': 'File updated successfully'})

if __name__ == '__main__':
    app.run(host='0.0.0.0', port=5000, debug=True)
