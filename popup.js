document.addEventListener('DOMContentLoaded', () => {
  const toggleButton = document.getElementById('toggleButton');

  chrome.storage.sync.get('extensionEnabled', (data) => {
    toggleButton.textContent = data.extensionEnabled ? 'Disable Extension' : 'Enable Extension';
  });

  toggleButton.addEventListener('click', () => {
    chrome.storage.sync.get('extensionEnabled', (data) => {
      const newState = !data.extensionEnabled;
      chrome.storage.sync.set({ extensionEnabled: newState }, () => {
        toggleButton.textContent = newState ? 'Disable Extension' : 'Enable Extension';
      });
    });
  });
});
