using Backend.Services.Common;
using Backend.Services.DTOs;

namespace Backend.Services.Carts;

/// <summary>Shopping cart of a single user. Every successful change returns the whole updated cart.</summary>
public interface ICartService
{
    Task<CartDto> GetAsync(int userId);

    /// <summary>Adds the quantity to the cart. Conflict when it would exceed the stock.</summary>
    Task<Result<CartDto>> AddItemAsync(int userId, int productId, int quantity);

    /// <summary>Sets the quantity of a product that is already in the cart.</summary>
    Task<Result<CartDto>> UpdateItemAsync(int userId, int productId, int quantity);

    Task<Result<CartDto>> RemoveItemAsync(int userId, int productId);
}
