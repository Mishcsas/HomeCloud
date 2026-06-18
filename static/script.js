let path = localStorage.getItem('path') ? localStorage.getItem('path') : 'storage';


let FirstSelect = false; //Проверка на первый выбор
let TouchStartX = 0; //Начальная позиция пальца x
let TouchStartY = 0; //Начальная позиция пальца y
let IsSelectMode = false; // Состояния селект мода
let Timer; //Таймер для отслеживания косания



//Загрузка данных с сервера
async function get_files_from_server() {
    let StorageGrid = document.getElementById('StorageGrid');
    StorageGrid.innerHTML = "";

    let response = await fetch('/api/get_files', {
        method : 'POST',
        headers : {
            'Content-Type' : 'application/json'
        },
        body : JSON.stringify({ 'path' : path }) 
        }
    );

    let result = await response.json();
    let files = result['files'];
    let folders = result['folders'];
    if (result['status'] == 'error') {
        alert('Ошибка с путями');
        return;
    }

    //Отображаем папки
    for (let folder of folders) {
        let element = document.createElement('div');
        element.className = 'StorageItem';
        element.setAttribute('data-name', folder);
        element.setAttribute('data-type', 'folder');

        // Навешиваем события управления нажатиями
        element.addEventListener('mousedown', (e) => start_press(e, element));
        element.addEventListener('mouseup', (e) => end_press(e, element, 1));
        element.addEventListener('mouseleave', cancel_press);

        // Навешиваем события управления нажатиями (Сенсорные экраны смартфонов)
        element.addEventListener('touchstart', (e) => start_press(e, element), { passive: true });
        element.addEventListener('touchend', (e) => end_press(e, element, 1));
        element.addEventListener('touchmove', cancel_press, { passive: true });
        element.addEventListener('touchcancel', cancel_press);

        let icon = '📁';

        element.innerHTML = `
            <div class="icon">${icon}</div> 
            <div class="name">${folder}</div>
        `;
        StorageGrid.appendChild(element);
    }

    //Отображаем файлы
    for (let file of files) {
        let element = document.createElement('div');
        element.className = 'StorageItem';
        element.setAttribute('data-name', file);
        element.setAttribute('data-type', 'file');

        // Навешиваем события управления нажатиями
        element.addEventListener('mousedown', (e) => start_press(e, element));
        element.addEventListener('mouseup', (e) => end_press(e, element, 0));
        element.addEventListener('mouseleave', cancel_press);

        // Навешиваем события управления нажатиями (Сенсорные экраны смартфонов)
        element.addEventListener('touchstart', (e) => start_press(e, element), { passive: true });
        element.addEventListener('touchend', (e) => end_press(e, element, 0));
        element.addEventListener('touchmove', cancel_press, { passive: true });
        element.addEventListener('touchcancel', cancel_press);

        let icon = '📄';

        element.innerHTML = `
            <div class="icon">${icon}</div>
            <div class="name">${file}</div>
        `;
        StorageGrid.appendChild(element);
    }

    render_bread_crumbs();
}



//Отправка данных на сервер
async function send_files_to_server() {

    let FileInput = document.getElementById('FileInput');
    let files = FileInput.files;
    let formData = new FormData();

    if (files.length == 0) {
        alert('Пустая посылка');
        return;
    }

    for (let file of files) {
        formData.append('files', file);
    }

    formData.append('path', path);

    responce = await fetch('/api/send_files', {
        method : 'POST',
        body : formData
        }  
    );

    result = await responce.json();

    if (result['status'] == 'error') {
        alert('Один из файлов уже существует на сервере');
        return;
    }

    get_files_from_server();
}



//Переключатель для ввода имени папки
async function toggle_modal(show) {
    let modal = document.getElementById('FolderModal');
    let input = document.getElementById('FolderNameInput');

    if (show) {
        modal.style.display = 'flex';
        input.focus();
        input.select();
    } else {
        modal.style.display = 'none';
        input.value = '';
    }
}



//Отправить запрос создания папки на сервер
async function make_folder() {
    let input = document.getElementById('FolderNameInput');
    let FolderName = input.value;
    
    if (FolderName == '') {
        alert('Имя папкм не может быть пустым');
        return;
    }

    response = await fetch('api/make_folder', {
        method : 'POST',
        headers : {
            'Content-Type': 'application/json'
        },
        body : JSON.stringify({'FolderName' : FolderName, 'path' : path})
        }
    );

    result = await response.json();

    if (result['status'] == 'ok') {
        await toggle_modal(0);
        get_files_from_server();
    } else {
        alert('Такая папка уже есть');
    }
}



//Склеивание путей
async function join_path(FileName) {
    let responce = await fetch('api/join_path', {
        method : 'POST',
        headers : {
            'Content-Type': 'application/json'
        },
        body : JSON.stringify({'path' : path, 'FileName' : FileName})
        }
    );
    let result = await responce.json();
    return result['path'];
}



//Открытие папки
async function open_folder(folder) {
    let FolderName = folder.getAttribute('data-name');
    let NewPath = await(join_path(FolderName));
    path = NewPath;
    localStorage.setItem('path', path);
    get_files_from_server();
}



//Прорисовка хлебных крошек
async function render_bread_crumbs() {
    let container = document.getElementById('BreadCrumbs');
    container.innerHTML = '';
    let parts = path.split('/');
    let CurPath = '';
    for (let ind = 0; ind < parts.length; ind++) {
        if (ind == 0) {
            CurPath = parts[ind];
        } else {
            CurPath = CurPath + '/' + parts[ind];
        }

        let item = document.createElement('span');
        item.className = 'BreadCrumbItem';

        item.textContent = (ind == 0) ? 'Главная' : parts[ind];

        if (ind == parts.length - 1) {
            item.classList.add('current');
        } else {
            let TargerPath = CurPath;
            item.onclick = () => jump_to_folder(TargerPath);
        }

        container.appendChild(item);

        if (ind < parts.length - 1) {
            let sep = document.createElement('span');
            sep.className = 'BreadCrumbsSeparator';
            sep.textContent = '/';
            container.appendChild(sep);
        }
    }
}



//Прыгнуть в указаную папку
async function jump_to_folder(TargetPath) {
    path = TargetPath;
    localStorage.setItem('path', path);
    get_files_from_server();
}



//Нажали на обьект
function start_press(event, element) {
    if (IsSelectMode) return;

    if (event.type == 'touchstart') {
        TouchStartX = event.touches[0].clientX;
        TouchStartY = event.touches[0].clientY;
    }

    Timer = setTimeout(() => {
        activate_select_mode(element);
    }, 300);
}



//Отпустили обьект
async function end_press(event, element, IsFolder) {
    if (event.type == 'touchend') {
        let TouchEndX = event.changedTouches[0].clientX;
        let TouchEndY = event.changedTouches[0].clientY;

        // Если передвижения больше 10 пикселей это скролл
        if (Math.abs(touchEndX - touchStartX) > 10 || Math.abs(touchEndY - touchStartY) > 10) {
            clearTimeout(Timer);
            return;
        }
    }

    clearTimeout(Timer);

    if (!IsSelectMode) {
        if (IsFolder) {
            open_folder(element);
        }
        return;
    }

    if (FirstSelect) {
        FirstSelect = false;
        //Элемент еще не выделен
        if (!element.classList.contains('selected')) {
            toggle_item_selection(element);
        }
        return;
    }

    toggle_item_selection(element);
}



// Отмена таймера
function cancel_press() {
    clearTimeout(Timer);
}



// Активация селект мода
function activate_select_mode(FirstElement) {
    IsSelectMode = true;
    FirstSelect = true;
    toggle_item_selection(FirstElement);
}



// Переключатель .selected на плитке
function toggle_item_selection(element) {
    element.classList.toggle('selected');
    update_action_bar_state();
}



// Проверка количества выделенных элементов и управление нижней панелью
function update_action_bar_state() {
    let SelectedElements = document.querySelectorAll('.StorageItem.selected');
    let ActionBar = document.getElementById('ActionBar');
    let CountText = document.getElementById('SelectedCountText');
    
    if (SelectedElements.length > 0) {
        CountText.textContent = `Выбрано объектов: ${SelectedElements.length}`;
        ActionBar.classList.add('active');
    } else {
        ActionBar.classList.remove('active');
        IsSelectMode = false;
    }
}



// Функция сбора массива выделенных файлов
function get_selected_items() {
    let SelectedElements = document.querySelectorAll('.StorageItem.selected');
    let items = [];
    
    for (let element of SelectedElements) {
        name = element.getAttribute('data-name');
        type = element.getAttribute('data-type');
        items.push({
                'name' : name,
                'type' : type
            }
        )
    }
    
    return items;
}



//Скачать выбраные обьекты
async function download_selected() {
    let ActionBar = document.getElementById('ActionBar');
    let items = await get_selected_items();
    let response = await fetch('api/download_selected', {
        method : 'POST',
        headers : {
            'Content-Type' : 'application/json'
        },
        body : JSON.stringify({'path' : path, 'items' : items}) 
        }
    );
    
    let blob = await response.blob();
    let DownloadUrl = window.URL.createObjectURL(blob);

    let FileName = 'DownloadFile';
    let disposition = response.headers.get('content-disposition');
    let parts = disposition.split('filename=');
    FileName = parts[1].replaceAll('"', '').trim();

    let link = document.createElement('a');
    link.href = DownloadUrl;
    link.download = FileName;

    document.body.appendChild(link);
    link.click();
    link.remove();

    window.URL.revokeObjectURL(DownloadUrl);

    ActionBar.classList.remove('active');
    IsSelectMode = false;
    get_files_from_server();
}



//Удалить выбраные обьекты
async function delete_selected() {
    let ActionBar = document.getElementById('ActionBar');
    let items = await get_selected_items();
    let responce = await fetch('api/delete_selected', {
        method : 'POST',
        headers : {
            'Content-Type' : 'application/json'
        },
        body : JSON.stringify({'path' : path, 'items' : items}) 
        }
    );

    ActionBar.classList.remove('active');
    IsSelectMode = false;
    get_files_from_server();
}



get_files_from_server();