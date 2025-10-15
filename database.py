from sqlalchemy import create_engine
from sqlalchemy.orm import scoped_session, sessionmaker
from flask import g
from models import Base

engine = None
db_session = None

def init_db(app):
    global engine, db_session
    
    engine = create_engine('sqlite:///codegen.db', echo=False)
    db_session = scoped_session(sessionmaker(bind=engine))
    
    Base.metadata.create_all(bind=engine)
    
    @app.teardown_appcontext
    def shutdown_session(exception=None):
        db_session.remove()

def get_db():
    if 'db' not in g:
        g.db = db_session()
    return g.db
