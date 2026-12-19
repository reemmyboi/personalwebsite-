/* GoatCounter extras: counts social link clicks and About Me visits as events.
   Page views themselves are counted by GoatCounter's count.js (see <head> in index.html).
   Results show up at https://reemperson.goatcounter.com */
(function(){
    function count(path, title){
        if(window.goatcounter && window.goatcounter.count){
            window.goatcounter.count({ path: path, title: title, event: true });
        }
    }

    function slug(text){
        return text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
    }

    // Social links: the fruit (and TikTok firefly) on the Media Tree, plus the buttons on About Me.
    document.addEventListener('click', function(e){
        const link = e.target.closest('.fruit, .hobby-cta');
        if(!link) return;

        let name;
        if(link.classList.contains('fruit')){
            const label = link.querySelector('.fruit-label');
            name = label ? label.textContent : link.href;
        }else{
            // About Me buttons have sentence text, so name them by site: discord.gg -> Discord
            const site = new URL(link.href).hostname.replace(/^www\./, '').split('.')[0];
            name = site.charAt(0).toUpperCase() + site.slice(1);
        }
        const where = link.classList.contains('fruit') ? 'media-tree' : 'about';
        count('click-' + where + '-' + slug(name), name.trim() + ' link (' + (where === 'about' ? 'About Me' : 'Media Tree') + ')');
    }, true);

    // About Me is shown without a page load, so count opening it as its own event.
    const showPage = window.showPage;
    if(typeof showPage === 'function'){
        window.showPage = function(pageId){
            showPage.apply(this, arguments);
            if(pageId === 'about') count('page-about', 'About Me page');
        };
    }
})();
