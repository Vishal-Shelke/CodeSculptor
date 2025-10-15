from sqlalchemy import Column, Integer, String, Text, DateTime, ForeignKey
from sqlalchemy.ext.declarative import declarative_base
from datetime import datetime

Base = declarative_base()

class Project(Base):
    __tablename__ = 'projects'
    
    id = Column(Integer, primary_key=True)
    name = Column(String(200), nullable=False)
    description = Column(Text)
    llm_provider = Column(String(50), default='gemini')
    llm_model = Column(String(100), default='gemini-2.5-flash')
    created_at = Column(DateTime, default=datetime.utcnow)

class File(Base):
    __tablename__ = 'files'
    
    id = Column(Integer, primary_key=True)
    project_id = Column(Integer, ForeignKey('projects.id'), nullable=False)
    path = Column(String(500), nullable=False)
    content = Column(Text)
    language = Column(String(50))
    created_at = Column(DateTime, default=datetime.utcnow)
