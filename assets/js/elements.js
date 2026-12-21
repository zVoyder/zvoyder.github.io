function setupProjectCardHover() {
    document.querySelectorAll('.project-card').forEach(card => {
        const img = card.querySelector('.project-img');
        if (!img || !img.dataset.gif) return;
        card.addEventListener('mouseenter', () => {
            img.dataset.static = img.src;
            img.src = img.dataset.gif;
        });
        card.addEventListener('mouseleave', () => {
            img.src = img.dataset.static;
        });
    });
}

function setupPanelVideoAutoplay() {
    stopAllVideos();

    window.addEventListener('hashchange', function () {
        if (location.hash.startsWith('#project-')) {
            var panelId = location.hash.substring(1);
            var panel = document.getElementById(panelId);
            if (panel) {
                var video = panel.querySelector('.project-video');
                if (video) {
                    if (video.tagName === 'VIDEO') {
                        video.currentTime = 0;
                        video.play();
                    } else if (video.tagName === 'IFRAME') {
                        let src = video.src;
                        if (!src.includes('autoplay=1')) {
                            src += (src.includes('?') ? '&' : '?') + 'autoplay=1';
                        }
                        video.src = src;
                    }
                }
            }
        } else {
            stopAllVideos();
        }
    });
}

function stopAllVideos() {
    var videos = document.querySelectorAll('.panel .project-video');
    videos.forEach(video => {
        if (video.tagName === 'VIDEO') {
            video.pause();
            video.currentTime = 0;
        } else if (video.tagName === 'IFRAME') {
            let src = video.src;
            video.src = '';
            setTimeout(() => {
                video.src = src.replace(/([&?])autoplay=1(&)?/, '$1').replace(/([&?])$/, '');
            }, 100);
        }
    });
}

function startLoadingBackground(onComplete) {
    setTimeout(() => {
        const loaderBg = document.getElementById('loader-bg');
        if (loaderBg) {
            loaderBg.style.transition = 'opacity 0.25s ease';
            loaderBg.style.opacity = '0';
            setTimeout(() => {
                loaderBg.remove();
                if (typeof onComplete === 'function')
                    onComplete();
            }, 250);
        } else {
            if (typeof onComplete === 'function')
                onComplete();
        }
    }, 500);
}

function setupBurgerMenu(onOpen, onClose) {
    document.querySelectorAll('.menu__item, .navbar-brand').forEach(item => {
        item.addEventListener('click', () => {
            const toggle = document.getElementById('menu__toggle');
            if (toggle) toggle.checked = false;
        });
    });

    document.getElementById('menu__toggle').addEventListener('change', function () {
        if (this.checked) {
            if (typeof onOpen === 'function')
                onOpen();
        } else {
            if (typeof onClose === 'function')
                onClose();
        }
    });
}
