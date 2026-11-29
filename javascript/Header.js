class Header {
    selectors = {
        root: '[data-js-header]',
        dropdownItem: '[data-dropdown]',
        dropdownToggle: '[data-dropdown-toggle]',
        dropdownMenu: '[data-dropdown-menu]',
    }

    stateClasses = {
        isOpen: 'is-open',
        isActive: 'is-active',
    }

    constructor() {
        this.rootElement = document.querySelector(this.selectors.root)
        this.dropdownToggles = this.rootElement
            ? [...this.rootElement.querySelectorAll(this.selectors.dropdownToggle)]
            : []

        if (this.rootElement && this.dropdownToggles.length) {
            this.bindEvents()
        }
    }

    closeAll = () => {
        this.dropdownToggles.forEach((toggle) => {
            const item = toggle.closest(this.selectors.dropdownItem)
            const menu = item?.querySelector(this.selectors.dropdownMenu)

            if (!item || !menu) return

            item.classList.remove(this.stateClasses.isOpen)
            toggle.setAttribute('aria-expanded', 'false')
            menu.setAttribute('hidden', '')
        })
    }

    onDropdownToggleClick = (event) => {
        const toggle = event.currentTarget
        const item = toggle.closest(this.selectors.dropdownItem)
        const menu = item.querySelector(this.selectors.dropdownMenu)

        const wasOpen = item.classList.contains(this.stateClasses.isOpen)

        this.closeAll()

        if (!wasOpen) {
            item.classList.add(this.stateClasses.isOpen)
            toggle.setAttribute('aria-expanded', 'true')
            menu.removeAttribute('hidden')
        }
    }

    onDocumentClick = (event) => {
        if (!event.target.closest(this.selectors.dropdownItem)) {
            this.closeAll()
        }
    }

    onKeydown = (event) => {
        if (event.key === 'Escape') {
            this.closeAll()
        }
    }

    bindEvents() {
        this.dropdownToggles.forEach((toggle) => {
            toggle.addEventListener('click', this.onDropdownToggleClick)
        })

        document.addEventListener('click', this.onDocumentClick)
        document.addEventListener('keydown', this.onKeydown)
    }
}

export default Header