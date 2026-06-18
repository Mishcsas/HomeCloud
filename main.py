from flask import Flask, render_template, request, jsonify, send_file, after_this_request
import os
import shutil
import zipfile
import uuid
import json


app = Flask(__name__)
app.config['CORS_EXPOSE_HEADERS'] = ['Content-Disposition']


#Отображение основной страницы
@app.route('/')
def index():
    return render_template('index.html')


#Получение файлов с сервера
@app.route('/api/get_files', methods = ['POST'])
def get_files():
    path = request.get_json().get('path', 'storage')
    if not os.path.isdir(path):
        return jsonify(
            {'status' : 'error'}
            )

    data = {'files' : [], 'folders' : [], 'status' : 'ok'}

    for FileName in os.listdir(path=path):
        FilePath = os.path.join(path, FileName)
        if (os.path.isdir(FilePath)):
            data['folders'].append(FileName)
        else:
            data['files'].append(FileName)

    return jsonify(data)


#Отправка данных на сервер
@app.route('/api/send_files', methods = ['POST'])
def send_files():
    path = request.form.get('path', 'storage')
    files = request.files.getlist('files')

    for file in files:
        FilePath = os.path.join(path, file.filename)
        if os.path.isfile(FilePath):
            return jsonify(
                {'status' : 'error'}
            )

    for file in files:
        FilePath = os.path.join(path, file.filename)
        file.save(FilePath)

    return jsonify(
        {'status' : 'ok'}
    )


#Создание папки
@app.route('/api/make_folder', methods = ['POST'])
def make_folder():
    path = request.get_json().get('path', 'storage')
    FolderName = request.get_json().get('FolderName', 'Новая Папка')
    FolderPath = os.path.join(path, FolderName)
    
    if os.path.exists(FolderPath):
        return jsonify(
            {'status' : 'error'}
        )
    
    os.mkdir(FolderPath)

    return jsonify(
        {'status' : 'ok'}
    )


#Склеивание путей
@app.route('/api/join_path', methods = ['POST'])
def join_path():
    path = request.get_json().get('path', 'storage')
    FileName = request.get_json().get('FileName', '')
    print(path, FileName)
    path = os.path.join(path, FileName)
    return jsonify(
        {'path' : path}
    )


#Удаление выбраных элементов
@app.route('/api/delete_selected', methods = ['POST'])
def delete_selected():
    path = request.get_json().get('path', 'storage')
    items = request.get_json().get('items', [])

    for item in items:
        name = item.get('name', '1.txt')
        Type = item.get('type', 'file')
        ItemPath = os.path.join(path, name)
        if Type == 'file':
            if os.path.isfile(ItemPath):
                os.remove(ItemPath)
        else:
            if os.path.isdir(ItemPath):
                shutil.rmtree(ItemPath)


    return jsonify(
        {'status' : 'ok'}
    )


#Скачивание выбраных элементов (если 1 то прямой ссылкой иначе закидываем в .zip архив)
@app.route('/api/download_selected', methods = ['POST'])
def download_selected():
    path = request.get_json().get('path', 'storage')
    items = request.get_json().get('items', [])

    if len(items) == 0:
        return jsonify({
            'status' : 'error'
        })
    
    if len(items) == 1:
        item = items[0]
        name = item.get('name', '1.txt')
        ItemPath = os.path.join(path, name)
        if os.path.isfile(ItemPath):
            return send_file(ItemPath, as_attachment=True, download_name=name)


    PathZip = f'{uuid.uuid4()}' + '.zip'

    with zipfile.ZipFile(PathZip, 'w', zipfile.ZIP_DEFLATED) as ZipArchive:
        for item in items:
            name = item.get('name', '1.txt')
            ItemPath = os.path.join(path, name)
            if not os.path.exists(ItemPath):
                continue
                
            if os.path.isfile(ItemPath):
                ZipArchive.write(ItemPath, arcname=name)

            elif os.path.isdir(ItemPath):
                for root, dirs, files in os.walk(ItemPath):
                    for file in files:
                        FullPath = os.path.join(root, file)
                        RelativePath = os.path.relpath(FullPath, path)
                        ZipArchive.write(FullPath, arcname=RelativePath)
            
    response = send_file(PathZip, as_attachment=True, download_name='archive.zip')
    response.headers['Access-Control-Expose-Headers'] = 'Content-Disposition'

    def remove_file(res):
        try:
            if os.path.exists(PathZip):
                os.remove(PathZip)
        except Exception as e:
            pass
        return res
    
    after_this_request(remove_file)
    return response


#Стартовая функция
def main():
    if not os.path.exists('storage'):
        print('Директория storage была создана')
        os.mkdir('storage')

    port = 5000
    host = '0.0.0.0'

    if os.path.isfile('config.json'):
        with open('config.json', 'r') as file:
            data = json.load(file)
            port = int(data.get('port', '5000'))
            host = data.get('host', '0.0.0.0')
            
    app.run(debug=True, port=port, host=host)


if __name__ == '__main__':
    main()