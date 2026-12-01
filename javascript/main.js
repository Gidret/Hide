import Header from "./Header.js"
import CreatePostModal from './CreatePostModal.js';
import FeedSort from './FeedSort.js';
import SearchBox from './SearchBox.js';
import FeedCategory from './FeedCategory.js';
import FeedCollections from './FeedCollections.js';
import RecentlyViewed from './RecentlyViewed.js';
import AuthRequiredModal from './AuthRequiredModal.js';
import AuthView from './AuthView.js';
import NotificationsPopover from './NotificationsPopover.js';
import Profile from './Profile.js';

new Profile();
new FeedCollections();
new RecentlyViewed();
new FeedCategory();
new CreatePostModal()
new FeedSort()
new SearchBox()
new AuthRequiredModal();
new AuthView();
new NotificationsPopover();
