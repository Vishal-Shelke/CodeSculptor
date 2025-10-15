import os
import json
from google import genai
from google.genai import types
import boto3

class LLMService:
    def __init__(self):
        self.gemini_client = genai.Client(api_key=os.environ.get("GEMINI_API_KEY"))
        
        aws_region = os.environ.get("AWS_REGION", "us-east-1")
        self.bedrock_client = None
        
        if os.environ.get("AWS_ACCESS_KEY_ID") and os.environ.get("AWS_SECRET_ACCESS_KEY"):
            self.bedrock_client = boto3.client(
                'bedrock-runtime',
                region_name=aws_region,
                aws_access_key_id=os.environ.get("AWS_ACCESS_KEY_ID"),
                aws_secret_access_key=os.environ.get("AWS_SECRET_ACCESS_KEY")
            )
    
    def generate_code(self, prompt, provider='gemini', model='gemini-2.5-flash'):
        system_prompt = """You are an expert full-stack developer. Generate complete, production-ready code based on the user's request.

Return your response in the following JSON format:
{
  "files": [
    {
      "path": "relative/path/to/file.ext",
      "content": "file content here",
      "language": "javascript|python|html|css|etc"
    }
  ],
  "structure": "Brief description of the project structure",
  "instructions": "Setup and run instructions"
}

Generate a complete, runnable application with:
- Proper project structure and organization
- All necessary files (frontend, backend, config, etc.)
- Dependencies and package files
- README with setup instructions
- Clean, well-commented code following best practices"""

        full_prompt = f"{system_prompt}\n\nUser Request: {prompt}"
        
        if provider == 'gemini':
            return self._generate_with_gemini(full_prompt, model)
        elif provider == 'bedrock':
            return self._generate_with_bedrock(full_prompt, model)
        else:
            raise ValueError(f"Unknown provider: {provider}")
    
    def refine_code(self, current_code, refinement_prompt, provider='gemini', model='gemini-2.5-flash'):
        files_context = "\n\n".join([
            f"File: {path}\n```\n{content}\n```"
            for path, content in current_code.items()
        ])
        
        system_prompt = """You are an expert full-stack developer. Refine the existing code based on the user's feedback.

Return your response in the following JSON format:
{
  "files": [
    {
      "path": "relative/path/to/file.ext",
      "content": "updated file content",
      "language": "javascript|python|html|css|etc"
    }
  ],
  "changes": "Summary of changes made",
  "instructions": "Updated setup/run instructions if needed"
}

IMPORTANT: You MUST return ALL files in the project, not just the ones you modified. Include both modified and unmodified files in the response."""

        full_prompt = f"{system_prompt}\n\nCurrent Code:\n{files_context}\n\nRefinement Request: {refinement_prompt}"
        
        if provider == 'gemini':
            return self._generate_with_gemini(full_prompt, model)
        elif provider == 'bedrock':
            return self._generate_with_bedrock(full_prompt, model)
        else:
            raise ValueError(f"Unknown provider: {provider}")
    
    def _generate_with_gemini(self, prompt, model):
        try:
            response = self.gemini_client.models.generate_content(
                model=model,
                contents=prompt,
                config=types.GenerateContentConfig(
                    response_mime_type="application/json"
                )
            )
            
            result = json.loads(response.text)
            return result
        
        except Exception as e:
            raise Exception(f"Gemini generation failed: {str(e)}")
    
    def _generate_with_bedrock(self, prompt, model):
        if not self.bedrock_client:
            raise Exception("Bedrock not configured. Please set AWS_ACCESS_KEY_ID and AWS_SECRET_ACCESS_KEY")
        
        try:
            body = json.dumps({
                "anthropic_version": "bedrock-2023-05-31",
                "max_tokens": 4096,
                "messages": [
                    {
                        "role": "user",
                        "content": prompt
                    }
                ]
            })
            
            response = self.bedrock_client.invoke_model(
                modelId=model,
                body=body
            )
            
            response_body = json.loads(response['body'].read())
            content = response_body['content'][0]['text']
            
            result = json.loads(content)
            return result
        
        except Exception as e:
            raise Exception(f"Bedrock generation failed: {str(e)}")
